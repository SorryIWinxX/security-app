/** Id of an application's card, so a blocked opening can take the recruiter to it. */
export const applicationAnchor = (applicationId: string): string => `application-${applicationId}`;

export function goToApplication(applicationId: string): void {
  const card = document.getElementById(applicationAnchor(applicationId));
  card?.scrollIntoView({ block: 'center' });
  card?.focus({ preventScroll: true });
}
