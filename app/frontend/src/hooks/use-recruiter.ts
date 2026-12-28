import { useQuery } from '@tanstack/react-query';
import React from 'react';
import { getRecruiters } from '@/services/recruiters';

export interface RecruiterSelection {
  readonly recruiterId: string;
  readonly select: (id: string) => void;
}

export const RecruiterContext = React.createContext<RecruiterSelection | null>(null);

/** The recruiter who is using the app. */
export function useRecruiter(): RecruiterSelection {
  const selection = React.useContext(RecruiterContext);
  if (selection === null) throw new Error('useRecruiter needs RecruiterProvider.');
  return selection;
}

export function useRecruiters() {
  return useQuery({ queryKey: ['recruiters'], queryFn: getRecruiters });
}
