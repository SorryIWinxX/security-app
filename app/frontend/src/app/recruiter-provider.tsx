import React from 'react';
import { RecruiterContext, useRecruiters } from '@/hooks/use-recruiter';

const STORAGE_KEY = 'recruiterId';

interface State {
  readonly selectedId: string | null;
}

interface Action {
  readonly type: 'recruiter.select';
  readonly payload: string;
}

function reducer(_state: State, action: Action): State {
  return { selectedId: action.payload };
}

function defaultState(): State {
  return { selectedId: localStorage.getItem(STORAGE_KEY) };
}

/** Remembers the recruiter in this browser; the first one is chosen until someone picks. */
export function RecruiterProvider({ children }: { readonly children: React.ReactNode }) {
  const [{ selectedId }, dispatch] = React.useReducer(reducer, undefined, defaultState);
  const { data: recruiters = [] } = useRecruiters();
  const selected = recruiters.find(({ id }) => id === selectedId) ?? recruiters[0];
  const recruiterId = selected?.id ?? '';

  const value = React.useMemo(
    () => ({
      recruiterId,
      select: (id: string): void => {
        localStorage.setItem(STORAGE_KEY, id);
        dispatch({ type: 'recruiter.select', payload: id });
      },
    }),
    [recruiterId],
  );
  return <RecruiterContext value={value}>{children}</RecruiterContext>;
}
