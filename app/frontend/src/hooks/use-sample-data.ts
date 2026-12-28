import { useWrite } from '@/hooks/use-write';
import { resetSampleData } from '@/services/sample-data';

export function useResetSampleData() {
  return useWrite(
    () => resetSampleData(),
    () => 'Sample data restored.',
  );
}
