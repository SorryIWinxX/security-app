import type { ApplicationStatus } from './application.entity';

/** Every change that a process allows. The last three statuses are final. */
const NEXT: Readonly<Record<ApplicationStatus, readonly ApplicationStatus[]>> = {
  submitted: ['in_process', 'rejected', 'withdrawn'],
  in_process: ['hired', 'rejected', 'withdrawn'],
  hired: [],
  rejected: [],
  withdrawn: [],
};

/**
 * The statuses that can change to `next`. A write uses them as its condition, so the database
 * checks the rule and saves the change in one step, and two people cannot both decide.
 */
export function statusesBefore(next: ApplicationStatus): ApplicationStatus[] {
  return (Object.keys(NEXT) as ApplicationStatus[]).filter((status) => NEXT[status].includes(next));
}
