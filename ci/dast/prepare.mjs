// Fills staging and writes the input of ZAP: node ci/dast/prepare.mjs <staging URL> <work folder>.
// ZAP invents ids and bodies that would answer 404 or 400. With real ones, the attacks reach the code.
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const [base, folder] = process.argv.slice(2);
const password = `Zap-${randomBytes(12).toString('hex')}`;
const run = randomBytes(4).toString('hex');

async function call(method, path, body, token) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}: ${text}`);
  return text && JSON.parse(text);
}

/** Nine digits and the check digit that the DIAN defines. */
function nit() {
  const digits = `9${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const sum = [41, 37, 29, 23, 19, 17, 13, 7, 3].reduce((total, weight, i) => total + weight * digits[i], 0);
  return `${digits}-${sum % 11 < 2 ? sum % 11 : 11 - (sum % 11)}`;
}

const company = (name) => ({ name, nit: nit(), city: 'Bogotá', description: 'Company for the scan' });
const opening = (title) => ({
  title,
  city: 'Bogotá',
  workMode: 'remote',
  contract: 'indefinite',
  salaryMin: 2000000,
  salaryMax: 3000000,
  description: 'Opening that exists only during the scan.',
});
const applicant = (name) => ({
  name,
  role: 'Auxiliar contable',
  city: 'Bogotá',
  email: `${name}-${run}@example.com`,
  password,
  acceptsDataPolicy: true,
});

const { DEMO_ADMIN_PASSWORD } = parseEnv(readFileSync(new URL('../../app/.env', import.meta.url), 'utf8'));
const admin = (await call('POST', '/auth/login', { email: 'dana@example.com', password: DEMO_ADMIN_PASSWORD })).accessToken;

const acting = await call('POST', '/admin/companies', { ...company('Scan'), email: `scan-${run}@example.com` }, admin);
const temporary = await call('POST', '/auth/login', { email: acting.email, password: acting.temporaryPassword });
const companyToken = (
  await call('POST', '/auth/password', { currentPassword: acting.temporaryPassword, password }, temporary.accessToken)
).accessToken;

// The admin's operations change other accounts: suspending the ones that scan would end the scan.
const target = await call('POST', '/admin/companies', { ...company('Target'), email: `target-${run}@example.com` }, admin);
const tokens = {};
for (const name of ['applicant', 'suspended', 'changer', 'leaver']) {
  tokens[name] = (await call('POST', '/auth/signup', applicant(name))).accessToken;
}
const suspended = (await call('GET', '/auth/me', undefined, tokens.suspended)).id;

const openings = [];
for (const title of ['To withdraw', 'To decide', 'To apply', 'To change']) {
  openings.push((await call('POST', '/company/openings', opening(title), companyToken)).id);
}
const [toWithdraw, toDecide, toApply, toChange] = openings;
const withdrawn = (await call('POST', '/me/applications', { openingId: toWithdraw }, tokens.applicant)).id;
const decided = (await call('POST', '/me/applications', { openingId: toDecide }, tokens.applicant)).id;

const ids = {
  '/api/admin/companies/{id}': target.id,
  '/api/admin/companies/{id}/status': target.id,
  '/api/admin/openings/{id}/status': toChange,
  '/api/admin/applicants/{id}/status': suspended,
  '/api/company/openings/{id}': toChange,
  '/api/company/openings/{id}/status': toChange,
  '/api/company/applications/{id}': decided,
  '/api/jobs/{id}': toApply,
  '/api/me/applications/{id}/withdraw': withdrawn,
};
const bodies = {
  'post /api/admin/companies': { ...company('New'), email: `new-${run}@example.com` },
  'put /api/admin/companies/{id}': company('Target changed'),
  'patch /api/admin/companies/{id}/status': { active: true },
  'patch /api/admin/openings/{id}/status': { status: 'open' },
  'patch /api/admin/applicants/{id}/status': { active: true },
  'put /api/company/profile': { city: 'Cali', description: 'Company for the scan' },
  'post /api/company/openings': opening('Created by ZAP'),
  'put /api/company/openings/{id}': opening('Changed by ZAP'),
  'patch /api/company/openings/{id}/status': { status: 'open' },
  'patch /api/company/applications/{id}': { status: 'in_process' },
  'put /api/me/profile': { name: 'Applicant', role: 'Contador', city: 'Cali', summary: 'Summary' },
  'post /api/me/applications': { openingId: toApply },
};
/** plan.yaml sends these with their own requests. */
const SENT_APART = [
  'post /api/auth/login',
  'post /api/auth/signup',
  'post /api/admin/companies/{id}/access',
  'post /api/auth/password',
  'delete /api/me',
  'post /api/sample-data/reset',
];
const QUERY = { search: 'contable', city: 'Bogotá', workMode: 'remote', contract: 'indefinite', page: '1' };

const full = await (await fetch(`${base}/api/docs-json`)).json();
writeFileSync(`${folder}/openapi-full.json`, JSON.stringify(full));

// A new operation without data here stays in the scan, and the coverage shows it as missing.
const scanned = structuredClone(full);
for (const [path, item] of Object.entries(scanned.paths)) {
  for (const [method, operation] of Object.entries(item)) {
    const name = `${method} ${path}`;
    if (SENT_APART.includes(name)) {
      delete item[method];
      continue;
    }
    for (const parameter of operation.parameters ?? []) {
      parameter.example = parameter.in === 'path' ? ids[path] : QUERY[parameter.name];
      delete parameter.schema?.example;
    }
    if (bodies[name]) operation.requestBody.content['application/json'] = { schema: schemaOf(bodies[name]) };
  }
  if (Object.keys(item).length === 0) delete scanned.paths[path];
}
writeFileSync(`${folder}/openapi.json`, JSON.stringify(scanned));

/** ZAP builds the bodies from the example of each property. */
function schemaOf(body) {
  const properties = Object.fromEntries(
    Object.entries(body).map(([key, value]) => [key, { type: typeof value === 'number' ? 'integer' : typeof value, example: value }]),
  );
  return { type: 'object', properties, required: Object.keys(body) };
}

const values = {
  ADMIN: admin,
  COMPANY: companyToken,
  APPLICANT: tokens.applicant,
  CHANGER: tokens.changer,
  LEAVER: tokens.leaver,
  TARGET: target.id,
  LOGIN_BODY: JSON.stringify({ email: 'dana@example.com', password: DEMO_ADMIN_PASSWORD }),
  SIGNUP_BODY: JSON.stringify(applicant('zap')),
  ACCESS_BODY: JSON.stringify({ email: `access-${run}@example.com` }),
  CHANGER_BODY: JSON.stringify({ currentPassword: password, password: `${password}-new` }),
  LEAVER_BODY: JSON.stringify({ password }),
};
const plan = readFileSync(new URL('plan.yaml', import.meta.url), 'utf8');
writeFileSync(`${folder}/plan.yaml`, plan.replace(/@([A-Z_]+)@/g, (text, name) => values[name] ?? text));
console.log(`Staging is ready: ${Object.values(full.paths).flatMap(Object.keys).length} operations, five tokens.`);
