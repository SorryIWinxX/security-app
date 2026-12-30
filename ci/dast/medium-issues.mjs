// Opens an issue for each medium alert of ZAP: node ci/dast/medium-issues.mjs reports/zap.json
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { zapAlerts } from '../gates.mjs';
import { openIssues } from '../github.mjs';

const plain = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

/** One issue per kind of alert, not per URL. The evidence stays in the report: it can have data. */
export function mediumIssues(report, runUrl) {
  return zapAlerts(report, 2).map(({ rule, path: name, alert }) => ({
    title: `[ZAP ${rule}] ${name}`,
    body: [
      `**Riesgo:** ${alert.riskdesc} · **CWE:** ${alert.cweid}`,
      '',
      plain(alert.desc),
      '',
      '**Dónde**',
      ...alert.instances.slice(0, 20).map(({ method, uri, param }) => `- \`${method} ${uri}\`${param ? ` (${param})` : ''}`),
      '',
      `**Solución sugerida:** ${plain(alert.solution)}`,
      '',
      `Ejecución: ${runUrl}`,
    ].join('\n'),
  }));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { GITHUB_SERVER_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID } = process.env;
  const report = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const issues = mediumIssues(report, `${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`);
  console.log(`${issues.length} medium alerts.`);
  await openIssues(issues, 'security/medium', 'fbca04', { reopen: true });
}
