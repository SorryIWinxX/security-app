import type { CandidateProfile } from '../candidates/candidates.dto';

/**
 * Case 8: Dana and Omar present Peter Vale to different clients at the same moment.
 * It resets the sample data first, and exits with code 1 unless exactly one succeeds.
 */
const API = `${process.env.BASE_URL ?? 'http://localhost:3000'}/api`;
const PETER = 'k6';

async function peterProfile(): Promise<CandidateProfile> {
  const response = await fetch(`${API}/candidates?id=${PETER}`);
  return (await response.json()) as CandidateProfile;
}

async function present(recruiterId: string, applicationId: string) {
  const response = await fetch(`${API}/applications/${applicationId}/present`, {
    method: 'POST',
    headers: { 'X-Recruiter-Id': recruiterId },
  });
  const body = (await response.json()) as { message?: string; action?: string };
  return { status: response.status, detail: [body.message, body.action].filter(Boolean).join(' ') };
}

async function main(): Promise<void> {
  const reset = await fetch(`${API}/sample-data/reset`, { method: 'POST' });
  if (!reset.ok) throw new Error(`Could not reset the sample data (${String(reset.status)}).`);

  const { applications } = await peterProfile();
  const support = applications.find(({ opening }) => opening.title === 'Customer Support Agent');
  const sales = applications.find(({ opening }) => opening.title === 'Sales Representative');
  if (!support || !sales) throw new Error('Peter Vale should have two drafts.');

  const [dana, omar] = await Promise.all([present('r1', support.id), present('r2', sales.id)]);
  console.log(`Dana → Customer Support Agent: ${String(dana.status)} ${dana.detail}`);
  console.log(`Omar → Sales Representative:   ${String(omar.status)} ${omar.detail}`);

  const saved = (await peterProfile()).applications.filter(({ status }) => status === 'presented');
  console.log(`Presented applications saved: ${String(saved.length)}`);

  const statuses = [dana.status, omar.status].sort().join();
  const passed = statuses === '200,409' && saved.length === 1;
  console.log(passed ? 'PASS: exactly one succeeded.' : 'FAIL');
  process.exitCode = passed ? 0 : 1;
}

void main();
