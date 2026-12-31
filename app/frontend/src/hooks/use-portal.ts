import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { flushSync } from 'react-dom';
import { useNavigate } from 'react-router';
import { useFeedback } from '@/hooks/use-feedback';
import { useAccount } from '@/hooks/use-session';
import { useWrite } from '@/hooks/use-write';
import type { Job, MyApplication } from '@/models/job';
import {
  applyTo,
  deleteAccount,
  getCities,
  getJob,
  getMyApplications,
  searchJobs,
  signUp,
  updateProfile,
  withdrawMine,
} from '@/services/portal';
import { sessionStore } from '@/services/session';
import type { ProfileFormValues } from '@/validations/portal';

export function useJobs(query: string) {
  return useQuery({
    queryKey: ['jobs', 'search', query],
    queryFn: () => searchJobs(query),
    placeholderData: keepPreviousData,
  });
}

export function useJob(id: string) {
  return useQuery({ queryKey: ['jobs', 'one', id], queryFn: () => getJob(id), retry: false });
}

export function useCities() {
  return useQuery({ queryKey: ['jobs', 'cities'], queryFn: getCities });
}

export function useSignUp() {
  return useMutation({
    mutationFn: signUp,
    onSuccess: ({ accessToken }) => {
      sessionStore.open(accessToken);
    },
  });
}

/** Only asks when the account is an applicant: the server refuses it to anyone else. */
export function useMyApplications() {
  const { data: account } = useAccount();
  return useQuery({
    queryKey: ['me', 'applications'],
    queryFn: getMyApplications,
    enabled: account?.role === 'candidate',
  });
}

export function useApply() {
  return useWrite(
    (job: Job) => applyTo(job.id),
    ({ title, company }) => `Te postulaste a ${title} en ${company}.`,
  );
}

export function useWithdrawMine() {
  return useWrite(
    ({ id }: MyApplication) => withdrawMine(id),
    ({ job }) => `Retiraste tu postulación a ${job.title}.`,
  );
}

export function useUpdateProfile() {
  return useWrite(
    (profile: ProfileFormValues) => updateProfile(profile),
    () => 'Perfil guardado.',
  );
}

export function useDeleteAccount() {
  const navigate = useNavigate();
  const notify = useFeedback();
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      // Leave first: closing the session on a private page goes to the login instead.
      flushSync(() => void navigate('/'));
      notify({ severity: 'success', message: 'Eliminamos tu cuenta y tus datos.' });
      sessionStore.close();
    },
  });
}
