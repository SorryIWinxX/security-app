// Decides whether the result of a scanner blocks the pipeline: node ci/gates.mjs <gate> <report>.
// The scanners only write reports, so every limit is in this file and has a test.
import { existsSync, globSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const DIRECT_LIMIT = 8;
const INDIRECT_LIMIT = 9;
const COVERAGE_LIMIT = 0.8;
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));

/** A suppression without a reason, a date and an owner is an error, not a suppression. */
export function checkSuppressions(list, today = new Date().toISOString().slice(0, 10)) {
  for (const [index, item] of list.entries()) {
    const missing = ['gate', 'rule', 'path', 'reason', 'date', 'owner'].filter((key) => !item[key]?.trim());
    if (missing.length > 0) throw new Error(`Suppression ${index + 1} has no ${missing.join(', ')}.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || item.date > today) {
      throw new Error(`Suppression ${index + 1} needs a real date as YYYY-MM-DD.`);
    }
  }
  return list;
}

/** `rule` and `path` must be equal to the ones of the finding: there are no patterns. */
function split(gate, findings, suppressions) {
  const isSuppressed = ({ rule, path }) =>
    suppressions.some((item) => item.gate === gate && item.rule === rule && item.path === path);
  return {
    blocking: findings.filter((finding) => !isSuppressed(finding)),
    suppressed: findings.filter(isSuppressed),
  };
}

export function sast(report, suppressions = []) {
  // A file that Semgrep could not read is a file without review.
  const failures = report.errors.filter((error) => error.level === 'error');
  if (failures.length > 0) throw new Error(`Semgrep had errors: ${failures.map((e) => e.message).join('; ')}`);
  if (report.paths.scanned.length === 0) throw new Error('Semgrep did not scan any file.');
  const findings = report.results
    .filter(({ extra }) => ['ERROR', 'HIGH', 'CRITICAL'].includes(extra.severity))
    .map(({ check_id, path, start, extra }) => ({
      rule: check_id,
      path,
      detail: `${extra.severity} line ${start.line}: ${extra.message.trim()}`,
    }));
  return split('sast', findings, suppressions);
}

/**
 * Trivy calls "direct" only what the root package.json asks for. In this monorepo that leaves out
 * the packages of the backend and the frontend, so the lockfile decides.
 */
export function directPackages({ packages }) {
  const direct = new Set();
  for (const [folder, workspace] of Object.entries(packages)) {
    if (folder.includes('node_modules')) continue;
    const names = Object.keys({ ...workspace.dependencies, ...workspace.devDependencies, ...workspace.optionalDependencies });
    for (const name of names) {
      const installed = packages[`${folder}/node_modules/${name}`] ?? packages[`node_modules/${name}`];
      if (installed?.version) direct.add(`${name}@${installed.version}`);
    }
  }
  return direct;
}

/** The highest CVSS v3 of any source. Without one, v4, and then the lowest score of its severity. */
export function score({ CVSS = {}, Severity }) {
  const best = (key) => Math.max(0, ...Object.values(CVSS).map((source) => source[key] ?? 0));
  return best('V3Score') || best('V40Score') || { CRITICAL: 9, HIGH: 8 }[Severity] || 0;
}

export function sca(report, lockfile, suppressions = []) {
  const direct = directPackages(lockfile);
  const results = report.Results ?? [];
  if (results.length === 0) throw new Error('Trivy did not find any dependency file.');
  const findings = results
    .flatMap(({ Target, Vulnerabilities = [] }) => Vulnerabilities.map((item) => ({ ...item, Target })))
    .map((item) => ({ item, isDirect: direct.has(`${item.PkgName}@${item.InstalledVersion}`), cvss: score(item) }))
    .filter(({ isDirect, cvss }) => cvss >= (isDirect ? DIRECT_LIMIT : INDIRECT_LIMIT))
    .map(({ item, isDirect, cvss }) => ({
      rule: item.VulnerabilityID,
      path: item.PkgName,
      detail: `CVSS ${cvss} ${isDirect ? 'direct' : 'indirect'} ${item.InstalledVersion}, fixed in ${item.FixedVersion || 'no version yet'}`,
    }));
  return split('sca', findings, suppressions);
}

export function image(report, suppressions = []) {
  const results = report.Results ?? [];
  if (results.length === 0) throw new Error('Trivy did not find anything in the image.');
  const findings = results
    .flatMap(({ Vulnerabilities = [] }) => Vulnerabilities)
    .filter(({ Severity }) => Severity === 'CRITICAL')
    .map((item) => ({
      rule: item.VulnerabilityID,
      path: item.PkgName,
      detail: `CRITICAL ${item.InstalledVersion}, fixed in ${item.FixedVersion || 'no version yet'}`,
    }));
  return split('image', findings, suppressions);
}

/** Images of Dockerfiles and compose files that have no tag, or that use `latest`. */
export function unpinnedImages(text) {
  const stages = new Set();
  const images = [];
  for (const line of text.split('\n')) {
    const from = /^\s*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/i.exec(line);
    const service = /^\s*image:\s*["']?([^\s"'#]+)/.exec(line);
    if (from) {
      if (!stages.has(from[1])) images.push(from[1]);
      if (from[2]) stages.add(from[2]);
    } else if (service) images.push(service[1]);
  }
  return images.filter((name) => {
    const tag = /:([^/:]+)$/.exec(name.split('@')[0])?.[1];
    return !tag || tag === 'latest';
  });
}

/** An operation counts only with a 2xx answer: a 401 or a 404 did not get to test it. */
export function coverage(openApi, har) {
  const operations = Object.entries(openApi.paths).flatMap(([path, item]) =>
    METHODS.filter((method) => item[method]).map((method) => ({
      name: `${method.toUpperCase()} ${path}`,
      method: method.toUpperCase(),
      // Fixed text wins over a parameter: /jobs/cities is not an answer of /jobs/{id}.
      parameters: path.split('{').length,
      pattern: new RegExp(`^${path.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[^}]+\}/g, '[^/]+')}$`),
    })),
  ).sort((a, b) => a.parameters - b.parameters);
  if (operations.length === 0) throw new Error('The OpenAPI document has no operations.');
  const covered = new Set();
  for (const { request, response } of har.log.entries) {
    if (response.status < 200 || response.status > 299) continue;
    const { pathname } = new URL(request.url);
    const operation = operations.find(({ method, pattern }) => method === request.method && pattern.test(pathname));
    if (operation) covered.add(operation.name);
  }
  return {
    ratio: covered.size / operations.length,
    covered: operations.map(({ name }) => name).filter((name) => covered.has(name)).sort(),
    missing: operations.map(({ name }) => name).filter((name) => !covered.has(name)).sort(),
  };
}

/** ZAP has no CRITICAL: 3 is its highest risk and 2 is medium. */
export function zapAlerts(report, risk) {
  return report.site.flatMap(({ alerts }) => alerts)
    .filter((alert) => Number(alert.riskcode) === risk && alert.confidence !== '0')
    .map((alert) => ({
      rule: alert.alertRef ?? alert.pluginid,
      path: alert.name ?? alert.alert,
      detail: `${alert.riskdesc}: ${[...new Set(alert.instances.map((i) => `${i.method} ${i.uri}`))].slice(0, 5).join(', ')}`,
      alert,
    }));
}

export function dast(report, openApi, har, suppressions = []) {
  if (report.site.length === 0) throw new Error('ZAP did not reach the server.');
  const result = split('dast', zapAlerts(report, 3), suppressions);
  const { ratio, covered, missing } = coverage(openApi, har);
  console.log(`Coverage: ${covered.length}/${covered.length + missing.length} operations (${(ratio * 100).toFixed(1)}%).`);
  if (missing.length > 0) console.log(`Not covered: ${missing.join(', ')}`);
  if (ratio < COVERAGE_LIMIT) {
    result.blocking.push({ rule: 'coverage', path: 'openapi', detail: `it must be ${COVERAGE_LIMIT * 100}% or more` });
  }
  return result;
}

function pins() {
  const files = globSync(['**/Dockerfile*', '**/*compose*.{yml,yaml}'], {
    exclude: (name) => /(^|\/)(node_modules|dist|reports)$/.test(name),
  });
  if (files.length === 0) throw new Error('No Dockerfile was found.');
  const blocking = files.flatMap((path) =>
    unpinnedImages(readFileSync(path, 'utf8')).map((name) => ({ rule: 'unpinned-image', path, detail: name })),
  );
  return { blocking, suppressed: [] };
}

function run([gate, ...files]) {
  const suppressions = checkSuppressions(readJson('security/suppressions.json'));
  const reports = files.map((file) => {
    if (!existsSync(file)) throw new Error(`There is no ${file}: the scanner did not finish.`);
    return readJson(file);
  });
  const gates = {
    sast: () => sast(reports[0], suppressions),
    sca: () => sca(reports[0], reports[1], suppressions),
    image: () => image(reports[0], suppressions),
    dast: () => dast(reports[0], reports[1], reports[2], suppressions),
    pins,
  };
  if (!Object.hasOwn(gates, gate)) throw new Error(`Unknown gate: ${gate}`);
  const { blocking, suppressed } = gates[gate]();
  for (const { rule, path, detail } of suppressed) console.log(`suppressed  ${rule}  ${path}  ${detail}`);
  for (const { rule, path, detail } of blocking) console.log(`BLOCKS  ${rule}  ${path}  ${detail}`);
  console.log(`${gate}: ${blocking.length} blocking, ${suppressed.length} suppressed.`);
  if (blocking.length > 0) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) run(process.argv.slice(2));
