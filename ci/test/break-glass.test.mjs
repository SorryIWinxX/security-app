import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { mediumIssues } from '../dast/medium-issues.mjs';
import { approvers, ownersOf, problems, uncovered } from '../break-glass.mjs';

const HOUR = 3600 * 1000;
const at = (hours) => new Date(Date.now() + hours * HOUR).toISOString();
const record = (changes = {}) => ({
  id: 'e1', incident: 'Login down', reason: 'Urgent', risk: 'A known CVE', requestedBy: 'author',
  skips: ['sca'], createdAt: at(-1), expiresAt: at(24), ...changes,
});

test('a record needs every field, a gate that can be skipped and 72 hours at most', () => {
  assert.deepEqual(problems(record()), []);
  const wrong = [
    { reason: '' }, { requestedBy: undefined }, { skips: [] }, { skips: ['secrets'] }, { skips: ['sca', 'tests'] },
    { expiresAt: at(-0.5) }, { createdAt: at(1) }, { expiresAt: at(72) }, { expiresAt: 'soon' },
  ];
  for (const change of wrong) assert.equal(problems(record(change)).length > 0, true, JSON.stringify(change));
});

test('only the failed gates that the record names are covered', () => {
  assert.deepEqual(uncovered(['sca', 'secrets'], [record()]), ['secrets']);
  assert.deepEqual(uncovered(['sca'], []), ['sca']);
});

const CODEOWNERS = '* @all\n/security/break-glass/ @Ana @luis @org/team # approvers\n';

test('the approvers are the people of the CODEOWNERS line, without teams', () => {
  assert.deepEqual(ownersOf(CODEOWNERS), ['ana', 'luis']);
  assert.deepEqual(ownersOf('* @all\n'), []);
});

const review = (login, state = 'APPROVED', commit_id = 'head') => ({ user: { login }, state, commit_id });

test('an approval counts once, from an owner, on the last commit and if it is still valid', () => {
  const who = (...reviews) => approvers(reviews, { owners: ['ana', 'luis', 'author'], author: 'Author', sha: 'head' });
  assert.deepEqual(who(review('Ana'), review('luis')), ['ana', 'luis']);
  assert.deepEqual(who(review('Ana'), review('ana')), ['ana']);
  assert.deepEqual(who(review('ana'), review('ana', 'CHANGES_REQUESTED')), []);
  assert.deepEqual(who(review('ana'), review('ana', 'COMMENTED')), ['ana']);
  assert.deepEqual(who(review('ana', 'APPROVED', 'old'), review('author'), review('other')), []);
});

// The whole command against a false GitHub API, with the files as the workflow has them.
const folder = mkdtempSync(join(tmpdir(), 'break-glass-'));
mkdirSync(join(folder, 'security/break-glass'), { recursive: true });
let reviews = [];
const opened = [];
const server = createServer((request, response) => {
  const path = request.url.split('?')[0].replace('/repos/o/r', '');
  let body = '';
  request.on('data', (part) => (body += part));
  request.on('end', () => {
    const answers = {
      'GET /pulls/7/files': () => [{ status: 'added', filename: 'security/break-glass/e1.json' }],
      'GET /pulls/7/reviews': () => reviews,
      'GET /contents/.github/CODEOWNERS': () => ({ content: Buffer.from(CODEOWNERS).toString('base64') }),
      'GET /commits/head/pulls': () => [{ number: 7 }],
      'GET /issues': () => opened,
      'POST /labels': () => ({}),
      'POST /issues': () => (opened.push(JSON.parse(body)), { html_url: 'url' }),
    };
    const answer = answers[`${request.method} ${path}`];
    response.writeHead(answer ? 200 : 404).end(JSON.stringify(answer ? answer() : { path }));
  });
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
after(() => {
  server.close();
  rmSync(folder, { recursive: true });
});

function run(command, { results = {}, saved = record() } = {}) {
  writeFileSync(join(folder, 'security/break-glass/e1.json'), JSON.stringify(saved));
  writeFileSync(join(folder, 'event.json'), JSON.stringify({
    pull_request: { number: 7, user: { login: 'author' }, head: { sha: 'head' }, base: { sha: 'base' } },
  }));
  const needs = Object.fromEntries(Object.entries({ secrets: 'success', sca: 'success', ...results }).map(([k, result]) => [k, { result }]));
  const child = spawn(process.execPath, [fileURLToPath(new URL('../break-glass.mjs', import.meta.url)), command], {
    cwd: folder,
    env: {
      GITHUB_API_URL: `http://127.0.0.1:${server.address().port}`, GITHUB_REPOSITORY: 'o/r', GITHUB_TOKEN: 't',
      GITHUB_EVENT_PATH: join(folder, 'event.json'), GITHUB_SHA: 'head', GITHUB_SERVER_URL: 'https://x', NEEDS: JSON.stringify(needs),
    },
  });
  return new Promise((resolve) => child.on('close', resolve));
}

test('decide: passes when all is green and blocks a failure without approvals', async () => {
  reviews = [];
  assert.equal(await run('decide'), 0);
  assert.equal(await run('decide', { results: { sca: 'failure' } }), 1);
  reviews = [review('ana')];
  assert.equal(await run('decide', { results: { sca: 'failure' } }), 1);
});

test('decide: two approvals open only what the record names, and only until it expires', async () => {
  reviews = [review('ana'), review('luis')];
  assert.equal(await run('decide', { results: { sca: 'failure' } }), 0);
  assert.equal(await run('decide', { results: { sca: 'failure', secrets: 'failure' } }), 1);
  assert.equal(await run('decide', { results: { sca: 'cancelled', dast: 'skipped' } }), 1);
  assert.equal(await run('decide', { results: { sca: 'failure' }, saved: record({ expiresAt: at(-0.5) }) }), 1);
});

test('issue: opens one critical issue per record', async () => {
  assert.equal(await run('issue'), 0);
  assert.equal(await run('issue'), 0);
  assert.equal(opened.length, 1);
  assert.deepEqual(opened[0].labels, ['security/critical']);
  assert.match(opened[0].body, /#7/);
});

test('a medium alert of ZAP becomes one issue, and the others do not', () => {
  const alert = (riskcode, name) => ({
    riskcode, name, alertRef: '1', confidence: '2', riskdesc: 'x', cweid: '79', desc: '<p>Text</p>', solution: '<p>Fix</p>',
    instances: [{ method: 'GET', uri: '/a', param: 'q' }, { method: 'GET', uri: '/b', param: '' }],
  });
  const issues = mediumIssues({ site: [{ alerts: [alert('2', 'CSP'), alert('3', 'High'), alert('1', 'Low')] }] }, 'run');
  assert.deepEqual(issues.map(({ title }) => title), ['[ZAP 1] CSP']);
});
