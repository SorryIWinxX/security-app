import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSuppressions, coverage, dast, directPackages, image, sast, sca, score, unpinnedImages } from '../gates.mjs';

const suppression = { gate: 'sast', rule: 'r1', path: 'a.ts', reason: 'false positive', date: '2026-12-29', owner: 'SorryIWinxX' };
const semgrep = (severity) => ({
  errors: [],
  paths: { scanned: ['a.ts'] },
  results: [{ check_id: 'r1', path: 'a.ts', start: { line: 1 }, extra: { severity, message: 'bad' } }],
});

test('SAST blocks high and critical, and lets the rest pass', () => {
  for (const severity of ['ERROR', 'HIGH', 'CRITICAL']) assert.equal(sast(semgrep(severity)).blocking.length, 1);
  for (const severity of ['WARNING', 'MEDIUM', 'INFO']) assert.equal(sast(semgrep(severity)).blocking.length, 0);
});

test('a suppression applies only to its rule, file and gate', () => {
  assert.equal(sast(semgrep('ERROR'), [suppression]).blocking.length, 0);
  for (const change of [{ rule: 'r2' }, { path: 'b.ts' }, { gate: 'sca' }]) {
    assert.equal(sast(semgrep('ERROR'), [{ ...suppression, ...change }]).blocking.length, 1);
  }
});

test('a suppression needs a reason, a real date and an owner', () => {
  assert.doesNotThrow(() => checkSuppressions([suppression], '2026-12-29'));
  for (const change of [{ reason: ' ' }, { owner: undefined }, { date: '' }, { date: 'today' }, { date: '2027-01-01' }]) {
    assert.throws(() => checkSuppressions([{ ...suppression, ...change }], '2026-12-29'));
  }
});

test('a scan that did not work is an error, not a pass', () => {
  assert.throws(() => sast({ errors: [], paths: { scanned: [] }, results: [] }));
  assert.throws(() => sast({ ...semgrep('INFO'), errors: [{ level: 'error', message: 'timeout' }] }));
  assert.throws(() => sca({ Results: [] }, { packages: {} }));
  assert.throws(() => image({}));
  assert.throws(() => dast({ site: [] }, { paths: {} }, { log: { entries: [] } }));
});

const lockfile = {
  packages: {
    '': { devDependencies: { eslint: '10' } },
    backend: { dependencies: { nest: '11', nested: '2' } },
    'node_modules/eslint': { version: '10.0.0' },
    'node_modules/nest': { version: '11.0.0', dependencies: { deep: '1' } },
    'node_modules/nested': { version: '1.0.0' },
    'backend/node_modules/nested': { version: '2.0.0' },
    'node_modules/deep': { version: '1.0.0' },
  },
};
const vulnerable = (PkgName, InstalledVersion, V3Score) => ({
  Results: [{ Target: 'package-lock.json', Vulnerabilities: [{ VulnerabilityID: 'CVE-1', PkgName, InstalledVersion, Severity: 'HIGH', CVSS: { nvd: { V3Score } } }] }],
});

test('the packages that a workspace asks for are direct, with the version it uses', () => {
  assert.deepEqual([...directPackages(lockfile)].sort(), ['eslint@10.0.0', 'nest@11.0.0', 'nested@2.0.0']);
});

test('SCA blocks from 8.0 if direct and from 9.0 if indirect', () => {
  const blocks = (...args) => sca(vulnerable(...args), lockfile).blocking.length === 1;
  assert.equal(blocks('nest', '11.0.0', 8), true);
  assert.equal(blocks('nest', '11.0.0', 7.9), false);
  assert.equal(blocks('deep', '1.0.0', 9), true);
  assert.equal(blocks('deep', '1.0.0', 8.9), false);
  assert.equal(blocks('nested', '1.0.0', 8), false);
});

test('the score is the highest v3, and without one it does not become zero', () => {
  assert.equal(score({ Severity: 'HIGH', CVSS: { nvd: { V3Score: 7 }, ghsa: { V3Score: 9.1 } } }), 9.1);
  assert.equal(score({ Severity: 'HIGH', CVSS: { ghsa: { V40Score: 8.7 } } }), 8.7);
  assert.equal(score({ Severity: 'CRITICAL' }), 9);
});

test('the image blocks critical, also without a fixed version', () => {
  const report = (Severity) => ({ Results: [{ Vulnerabilities: [{ VulnerabilityID: 'CVE-1', PkgName: 'zlib', Severity }] }] });
  assert.equal(image(report('CRITICAL')).blocking.length, 1);
  assert.equal(image(report('HIGH')).blocking.length, 0);
});

test('an image needs a tag that is not latest', () => {
  const text = [
    'FROM node:24.1.0-alpine@sha256:abc AS build',
    'FROM build',
    'FROM --platform=linux/amd64 node',
    'FROM node:latest AS other',
    'FROM registry:5000/node',
    '    image: mysql:8.4.13',
    '    image: "redis"',
  ].join('\n');
  assert.deepEqual(unpinnedImages(text), ['node', 'node:latest', 'registry:5000/node', 'redis']);
});

const openApi = { paths: { '/api/jobs': { get: {}, post: {} }, '/api/jobs/{id}': { get: {} }, '/api/jobs/cities': { get: {} } } };
const entry = (method, path, status) => ({ request: { method, url: `http://app:3000${path}` }, response: { status } });

test('coverage counts only operations with a successful answer', () => {
  const entries = [
    entry('GET', '/api/jobs?page=1', 200),
    entry('POST', '/api/jobs', 401),
    entry('GET', '/api/jobs/o1', 404),
    entry('GET', '/api/jobs/cities', 200),
  ];
  const result = coverage(openApi, { log: { entries } });
  assert.deepEqual(result.covered, ['GET /api/jobs', 'GET /api/jobs/cities']);
  assert.equal(result.ratio, 0.5);
});

test('DAST blocks a high alert or a low coverage, and not a medium alert', () => {
  const all = { log: { entries: [entry('GET', '/api/jobs', 200), entry('POST', '/api/jobs', 201), entry('GET', '/api/jobs/o1', 200), entry('GET', '/api/jobs/cities', 200)] } };
  const report = (riskcode) => ({ site: [{ alerts: [{ riskcode, confidence: '2', pluginid: '1', alertRef: '1', name: 'SQL Injection', riskdesc: 'x', instances: [{ method: 'GET', uri: '/' }] }] }] });
  assert.equal(dast(report('3'), openApi, all).blocking.length, 1);
  assert.equal(dast(report('2'), openApi, all).blocking.length, 0);
  assert.equal(dast(report('1'), openApi, { log: { entries: [] } }).blocking[0].rule, 'coverage');
});
