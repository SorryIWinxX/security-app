import type { Candidate } from '../candidates/candidate.entity';
import type { Opening, OpeningStatus } from '../openings/opening.entity';
import { checkAccept, checkAdd, checkPresent, checkReject, checkWithdraw } from './application-rules';
import type { Application, ApplicationStatus } from './application.entity';

const candidate: Candidate = { id: 'k', name: 'Ana', role: 'Sales', summary: 'Sells.', city: 'Cali' };

function opening(id: string, clientId: string, status: OpeningStatus = 'open'): Opening {
  return {
    id,
    clientId,
    client: { id: clientId, name: `Client ${clientId}` },
    title: id,
    status,
    city: 'Cali',
    workMode: 'onsite',
    contract: 'indefinite',
    salaryMin: null,
    salaryMax: null,
    description: null,
    publishedAt: new Date(0),
  };
}

function application(target: Opening, status: ApplicationStatus): Application {
  return {
    id: `${target.id}-${status}`,
    candidateId: candidate.id,
    openingId: target.id,
    opening: target,
    status,
    updatedById: null,
    updatedBy: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

const dental = opening('dental', 'c1');
const dentalOffice = opening('dental-office', 'c1');
const roofing = opening('roofing', 'c2');
const closed = opening('closed', 'c2', 'closed');

describe('checkAdd', () => {
  it('allows an open opening', () => {
    expect(checkAdd(candidate, roofing, [])).toBeNull();
  });

  it('blocks a closed opening', () => {
    expect(checkAdd(candidate, closed, [])).toMatchObject({ code: 'OPENING_CLOSED' });
  });

  it.each(['draft', 'presented', 'submitted'] as const)('blocks a second application when one is %s', (status) => {
    expect(checkAdd(candidate, dental, [application(dental, status)])).toMatchObject({
      code: 'ALREADY_ACTIVE',
      applicationIds: [`dental-${status}`],
    });
  });

  it('allows adding again after a withdrawal', () => {
    expect(checkAdd(candidate, dental, [application(dental, 'withdrawn')])).toBeNull();
  });

  it('blocks another client while presented, naming every application to withdraw', () => {
    const block = checkAdd(candidate, roofing, [
      application(dental, 'presented'),
      application(dentalOffice, 'presented'),
    ]);
    expect(block).toMatchObject({
      code: 'RESERVED',
      message: 'Ana tiene una reserva con Client c1.',
      applicationIds: ['dental-presented', 'dental-office-presented'],
    });
  });

  it('allows another opening of the client that reserved the candidate', () => {
    expect(checkAdd(candidate, dentalOffice, [application(dental, 'presented')])).toBeNull();
  });

  it('does not reserve with drafts or withdrawn applications', () => {
    const applications = [application(dental, 'draft'), application(dentalOffice, 'withdrawn')];
    expect(checkAdd(candidate, roofing, applications)).toBeNull();
  });

  it('allows a draft without a summary', () => {
    expect(checkAdd({ ...candidate, summary: '' }, roofing, [])).toBeNull();
  });
});

describe('checkPresent', () => {
  const draft = application(dental, 'draft');

  it('allows a draft', () => {
    expect(checkPresent(candidate, draft, [draft])).toBeNull();
  });

  it('blocks a draft when its opening has closed', () => {
    const late = application(closed, 'draft');
    expect(checkPresent(candidate, late, [late])).toMatchObject({ code: 'OPENING_CLOSED' });
  });

  it('blocks a draft when another client reserved the candidate', () => {
    expect(
      checkPresent(candidate, draft, [draft, application(roofing, 'presented')]),
    ).toMatchObject({ code: 'RESERVED' });
  });

  it.each(['', '   '])('needs a summary, not %j', (summary) => {
    expect(checkPresent({ ...candidate, summary }, draft, [draft])).toMatchObject({
      code: 'SUMMARY_MISSING',
    });
  });

  it.each(['presented', 'withdrawn', 'submitted', 'rejected'] as const)('blocks an application already %s', (status) => {
    const other = application(dental, status);
    expect(checkPresent(candidate, other, [other])).toMatchObject({ code: 'NOT_A_DRAFT' });
  });
});

describe('checkWithdraw', () => {
  it('allows active applications only', () => {
    expect(checkWithdraw(application(dental, 'draft'))).toBeNull();
    expect(checkWithdraw(application(dental, 'presented'))).toBeNull();
    expect(checkWithdraw(application(dental, 'withdrawn'))).toMatchObject({
      code: 'ALREADY_WITHDRAWN',
    });
  });
});

describe('what a person sent', () => {
  const sent = application(roofing, 'submitted');

  it('can be accepted or rejected', () => {
    expect(checkAccept(candidate, sent, [sent])).toBeNull();
    expect(checkReject(sent)).toBeNull();
  });

  it('cannot be accepted while another client has the candidate, but can be rejected', () => {
    const presented = application(dental, 'presented');
    expect(checkAccept(candidate, sent, [sent, presented])).toMatchObject({ code: 'RESERVED' });
    expect(checkReject(sent)).toBeNull();
  });

  it('cannot be accepted once the opening is closed', () => {
    const late = application(closed, 'submitted');
    expect(checkAccept(candidate, late, [late])).toMatchObject({ code: 'OPENING_CLOSED' });
  });

  it.each(['draft', 'presented', 'withdrawn', 'rejected'] as const)('is not a %s one', (status) => {
    const other = application(roofing, status);
    expect(checkAccept(candidate, other, [other])).toMatchObject({ code: 'NOT_SUBMITTED' });
    expect(checkReject(other)).toMatchObject({ code: 'NOT_SUBMITTED' });
  });

  it('leaves the opening free for another try after a rejection', () => {
    expect(checkAdd(candidate, roofing, [application(roofing, 'rejected')])).toBeNull();
  });
});
