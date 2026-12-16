import { useQuery } from '@tanstack/react-query';
import { sharedGradesSchema, type SharedGrades } from '../contract';
import { request } from './client';

export type { SharedGrades };

/** GET /shared-grades/{token}: público, sem login (404 token inválido, 410 `link_expired`). Contrato em src/contract/grades.ts. */
export function getSharedGrades(token: string): Promise<SharedGrades> {
  return request(`/shared-grades/${encodeURIComponent(token)}`, { schema: sharedGradesSchema });
}

export function useSharedGrades(token: string) {
  return useQuery({
    queryKey: ['shared-grades', token],
    queryFn: () => getSharedGrades(token),
    retry: false,
    staleTime: 5 * 60_000,
  });
}
