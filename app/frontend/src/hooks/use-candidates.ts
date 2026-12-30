import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useWrite } from '@/hooks/use-write';
import { getCandidateProfile, searchCandidates, updateSummary } from '@/services/candidates';

export function useCandidates(search: string) {
  return useQuery({
    queryKey: ['candidates', 'search', search],
    queryFn: () => searchCandidates(search),
    placeholderData: keepPreviousData,
  });
}

export function useCandidateProfile(id: string) {
  return useQuery({
    queryKey: ['candidates', 'profile', id],
    queryFn: () => getCandidateProfile(id),
  });
}

export function useUpdateSummary(id: string) {
  return useWrite(
    (summary: string) => updateSummary(id, summary),
    () => 'Resumen guardado.',
  );
}
