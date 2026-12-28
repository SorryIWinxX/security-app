import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFeedback } from '@/hooks/use-feedback';

/**
 * A mutation that reports its result and reloads what is on screen. It reloads after an error
 * too: when another recruiter acted first, the reload shows the new reason next to the button.
 *
 * @param mutationFn Call to the API.
 * @param success Message when it works.
 * @returns React Query mutation; it stays pending until the screen is up to date.
 *
 * @author Daniel Fernando La Rotta Peña
 * @version 2026-12-25
 * @since 1.0.0
 */
export function useWrite<Input>(
  mutationFn: (input: Input) => Promise<unknown>,
  success: (input: Input) => string,
) {
  const queryClient = useQueryClient();
  const notify = useFeedback();
  return useMutation({
    mutationFn,
    onSuccess: (_data, input) => {
      notify({ severity: 'success', message: success(input) });
    },
    onError: (error) => {
      notify({ severity: 'error', message: error.message });
    },
    onSettled: () => queryClient.invalidateQueries(),
  });
}
