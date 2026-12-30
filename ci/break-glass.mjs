// Break-glass: lets an urgent change in when a gate blocks it, with two approvals and a record.
//   node ci/break-glass.mjs decide   last job of the pipeline: all green, or a valid break-glass
//   node ci/break-glass.mjs issue    after the merge: opens the CRITICAL issue
import { readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { get, getAll, openIssues } from './github.mjs';

const FOLDER = 'security/break-glass';
const APPROVALS = 2;
const MAX_HOURS = 72;
/** Never `secrets` (a published secret cannot be taken back) nor `tests` (the change has to work). */
const SKIPPABLE = ['sast', 'sca', 'image', 'iac', 'dast'];

/** The problems of a record; empty if it is valid now. */
export function problems(record, now = new Date()) {
  const found = [];
  for (const key of ['id', 'incident', 'reason', 'risk', 'requestedBy', 'createdAt', 'expiresAt']) {
    if (typeof record[key] !== 'string' || !record[key].trim()) found.push(`it has no ${key}`);
  }
  if (!Array.isArray(record.skips) || record.skips.length === 0) found.push('it has no skips');
  else {
    const forbidden = record.skips.filter((gate) => !SKIPPABLE.includes(gate));
    if (forbidden.length > 0) found.push(`it cannot skip ${forbidden.join(', ')}`);
  }
  const [from, to] = [Date.parse(record.createdAt), Date.parse(record.expiresAt)];
  if (Number.isNaN(from) || Number.isNaN(to)) found.push('its dates are not valid');
  else {
    if (from > now) found.push('it starts in the future');
    if (to <= now) found.push('it expired');
    if (to - from > MAX_HOURS * 3600 * 1000) found.push(`it lasts more than ${MAX_HOURS} hours`);
  }
  return found;
}

/** The people that CODEOWNERS names for the records. The last line that matches wins, as in GitHub. */
export function ownersOf(codeowners) {
  const lines = codeowners.split('\n').map((line) => line.replace(/#.*/, '').trim().split(/\s+/));
  const line = lines.findLast(([pattern]) => pattern === `/${FOLDER}/`) ?? [];
  // A team (@org/team) has no login to compare with, so it does not count.
  return line.slice(1).filter((name) => /^@[^/]+$/.test(name)).map((name) => name.slice(1).toLowerCase());
}

/** Owners whose last review approves this exact commit. The author never counts. */
export function approvers(reviews, { owners, author, sha }) {
  const last = new Map();
  for (const { user, state, commit_id } of reviews) {
    if (user && state !== 'COMMENTED') last.set(user.login.toLowerCase(), { state, commit_id });
  }
  return [...last]
    .filter(([login, { state, commit_id }]) => state === 'APPROVED' && commit_id === sha && owners.includes(login) && login !== author.toLowerCase())
    .map(([login]) => login);
}

export function failedJobs(needs) {
  return Object.entries(needs).filter(([, { result }]) => result !== 'success').map(([name]) => name);
}

/** Which failed jobs no valid record covers. */
export function uncovered(failed, records) {
  const covered = new Set(records.flatMap(({ skips }) => skips));
  return failed.filter((name) => !covered.has(name));
}

const readRecord = (file) => JSON.parse(readFileSync(file, 'utf8'));
const recordFiles = () => readdirSync(FOLDER).filter((name) => name.endsWith('.json')).map((name) => `${FOLDER}/${name}`);

async function decide() {
  const failed = failedJobs(JSON.parse(process.env.NEEDS));
  if (failed.length === 0) return console.log('Every gate passed.');
  console.log(`Did not pass: ${failed.join(', ')}`);

  const event = readRecord(process.env.GITHUB_EVENT_PATH);
  const pull = event.pull_request;
  // In a pull request only a record that it adds counts, so nobody uses the emergency of another.
  // In main, the record is there because the pull request had the approvals.
  const files = pull
    ? (await getAll(`/pulls/${pull.number}/files`))
        .filter(({ status, filename }) => status === 'added' && filename.startsWith(`${FOLDER}/`) && filename.endsWith('.json'))
        .map(({ filename }) => filename)
    : recordFiles();

  const valid = [];
  for (const file of files) {
    const record = readRecord(file);
    const found = problems(record);
    if (found.length > 0) console.log(`${file} does not count: ${found.join('; ')}.`);
    else valid.push(record);
  }
  const blocked = uncovered(failed, valid);
  if (blocked.length > 0) throw new Error(`Blocked by: ${blocked.join(', ')}.`);

  if (pull) {
    // CODEOWNERS of the base branch: a pull request cannot name its own approvers.
    const { content } = await get(`/contents/.github/CODEOWNERS?ref=${pull.base.sha}`);
    const owners = ownersOf(Buffer.from(content, 'base64').toString('utf8'));
    const reviews = await getAll(`/pulls/${pull.number}/reviews`);
    const approved = approvers(reviews, { owners, author: pull.user.login, sha: pull.head.sha });
    console.log(`Approved by: ${approved.join(', ') || 'nobody'}.`);
    if (approved.length < APPROVALS) {
      throw new Error(`Break-glass needs ${APPROVALS} approvals from CODEOWNERS on the last commit. After them, re-run this job.`);
    }
  }
  console.log(`::warning title=Break-glass::${valid.map(({ id }) => id).join(', ')} lets this in without: ${failed.join(', ')}.`);
}

async function issue() {
  const { GITHUB_SHA, GITHUB_SERVER_URL, GITHUB_REPOSITORY } = process.env;
  const [pull] = await get(`/commits/${GITHUB_SHA}/pulls`);
  const issues = recordFiles().map((file) => {
    const record = readRecord(file);
    return {
      title: `[CRITICAL] Break-glass ${record.id}`,
      body: [
        `Se usó el procedimiento de emergencia. Este issue se cierra cuando ${record.skips.join(', ')} vuelva a pasar.`,
        '',
        `- **Incidente:** ${record.incident}`,
        `- **Razón:** ${record.reason}`,
        `- **Riesgo aceptado:** ${record.risk}`,
        `- **Controles omitidos:** ${record.skips.join(', ')}`,
        `- **Solicitado por:** ${record.requestedBy}`,
        `- **Vence:** ${record.expiresAt}`,
        `- **PR con las aprobaciones:** ${pull ? `#${pull.number}` : 'no se encontró: revisar cómo llegó este registro a main'}`,
        `- **Registro:** ${GITHUB_SERVER_URL}/${GITHUB_REPOSITORY}/blob/${GITHUB_SHA}/${file}`,
      ].join('\n'),
    };
  });
  await openIssues(issues, 'security/critical', 'b60205', { reopen: false });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const commands = { decide, issue };
  if (!Object.hasOwn(commands, process.argv[2])) throw new Error('Use: decide or issue.');
  await commands[process.argv[2]]();
}
