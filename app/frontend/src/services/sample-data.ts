import { request } from '@/services/http';

export function resetSampleData(): Promise<unknown> {
  return request('POST', '/sample-data/reset');
}
