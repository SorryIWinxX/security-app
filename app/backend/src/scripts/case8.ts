import { demoUsers } from '../auth/demo-users';
import type { CandidateProfile } from '../candidates/candidates.dto';

/**
 * Case 8: Dana and Omar present Peter Vale to different clients at the same moment.
 * It logs in with the demo accounts and resets the sample data first, and exits with code 1 unless exactly one succeeds.
 */
const API = `${process.env.BASE_URL ?? 'http://localhost:3000'}/api`;
const PETER = 'k6';

type Headers = Readonly<Record<string, string>>;

/** Logs in as the demo account of a recruiter and returns the headers for the next requests. */
async function logIn(recruiterId: string): Promise<Headers> {
  const user = (await demoUsers()).find((item) => item.recruiterId === recruiterId);
  const password = user && process.env[user.passwordVariable];
  if (!password) throw new Error(`${user?.passwordVariable ?? recruiterId} is not set.`);
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: user.email, password }),
  });
  if (!response.ok) throw new Error(`Could not log in as ${recruiterId} (${String(response.status)}).`);
  const { accessToken } = (await response.json()) as { accessToken: string };
  return { Authorization: `Bearer ${accessToken}` };
}

async function peterProfile(headers: Headers): Promise<CandidateProfile> {
  const response = await fetch(`${API}/candidates?id=${PETER}`, { headers });
  return (await response.json()) as CandidateProfile;
}

async function present(headers: Headers, applicationId: string) {
  const response = await fetch(`${API}/applications/${applicationId}/present`, {
    method: 'POST',
    headers,
  });
  const body = (await response.json()) as { message?: string; action?: string };
  return { status: response.status, detail: [body.message, body.action].filter(Boolean).join(' ') };
}

async function main(): Promise<void> {
  const [asDana, asOmar] = await Promise.all([logIn('r1'), logIn('r2')]);
  const reset = await fetch(`${API}/sample-data/reset`, { method: 'POST', headers: asDana });
  if (!reset.ok) throw new Error(`Could not reset the sample data (${String(reset.status)}).`);

  const { applications } = await peterProfile(asDana);
  const support = applications.find(({ opening }) => opening.title === 'Agente de servicio al cliente');
  const sales = applications.find(({ opening }) => opening.title === 'Representante de ventas');
  if (!support || !sales) throw new Error('Peter Vale should have two drafts.');

  const [dana, omar] = await Promise.all([
    present(asDana, support.id),
    present(asOmar, sales.id),
  ]);
  console.log(`Dana → Agente de servicio al cliente: ${String(dana.status)} ${dana.detail}`);
  console.log(`Omar → Representante de ventas:   ${String(omar.status)} ${omar.detail}`);

  const saved = (await peterProfile(asDana)).applications.filter(({ status }) => status === 'presented');
  console.log(`Presented applications saved: ${String(saved.length)}`);

  const statuses = [dana.status, omar.status].sort().join();
  const passed = statuses === '200,409' && saved.length === 1;
  console.log(passed ? 'PASS: exactly one succeeded.' : 'FAIL');
  process.exitCode = passed ? 0 : 1;
}

void main();
