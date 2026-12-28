import { Alert, Snackbar } from '@mui/material';
import React from 'react';
import { type Feedback, FeedbackContext } from '@/hooks/use-feedback';

interface State {
  readonly feedback: Feedback | null;
  readonly open: boolean;
}

type Action =
  | { readonly type: 'feedback.show'; readonly payload: Feedback }
  | { readonly type: 'feedback.close' };

const defaultState: State = { feedback: null, open: false };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'feedback.show':
      return { feedback: action.payload, open: true };
    case 'feedback.close':
      return { ...state, open: false };
  }
}

export function FeedbackProvider({ children }: { readonly children: React.ReactNode }) {
  const [{ feedback, open }, dispatch] = React.useReducer(reducer, defaultState);
  const notify = React.useCallback((payload: Feedback): void => {
    dispatch({ type: 'feedback.show', payload });
  }, []);
  const close = (): void => {
    dispatch({ type: 'feedback.close' });
  };

  return (
    <FeedbackContext value={notify}>
      {children}
      <Snackbar
        open={open}
        // An error explains what to do, so it stays until the recruiter closes it.
        autoHideDuration={feedback?.severity === 'error' ? null : 4000}
        onClose={(_event, reason) => {
          if (reason !== 'clickaway') close();
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={feedback?.severity} variant="filled" onClose={close}>
          {feedback?.message}
        </Alert>
      </Snackbar>
    </FeedbackContext>
  );
}
