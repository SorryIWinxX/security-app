import { statusesBefore } from './application-rules';
import { APPLICATION_STATUSES } from './application.entity';

it.each([
  ['submitted', []],
  ['in_process', ['submitted']],
  ['hired', ['in_process']],
  ['rejected', ['submitted', 'in_process']],
  ['withdrawn', ['submitted', 'in_process']],
] as const)('only allows %s after %j', (next, before) => {
  expect(statusesBefore(next)).toEqual(before);
});

it('never leaves a final status', () => {
  const left = APPLICATION_STATUSES.flatMap((next) => statusesBefore(next));
  expect(left).not.toEqual(expect.arrayContaining(['hired']));
  expect(left).not.toEqual(expect.arrayContaining(['rejected']));
  expect(left).not.toEqual(expect.arrayContaining(['withdrawn']));
});
