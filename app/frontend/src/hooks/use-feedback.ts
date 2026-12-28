import React from 'react';

export interface Feedback {
  readonly severity: 'success' | 'error';
  readonly message: string;
}

export const FeedbackContext = React.createContext<((feedback: Feedback) => void) | null>(null);

/** Shows a message in the global snackbar. */
export function useFeedback(): (feedback: Feedback) => void {
  const notify = React.useContext(FeedbackContext);
  if (notify === null) throw new Error('useFeedback needs FeedbackProvider.');
  return notify;
}
