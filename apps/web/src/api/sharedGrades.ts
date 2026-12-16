import { useQuery } from '@tanstack/react-query';
import { z } from 'zod/mini';
import { request } from './client';

/**
 * Grades salvas abertas por link assinado (sem login). PROPOSTA de contrato, ainda não publicada na API
 * (ver docs/specs/2026-12-14-turmas-ofertadas-grade.md): `GET /shared-grades/{token}` -> 200 com o corpo abaixo, 404 se o
 * token for inválido e 410 se o link venceu. Quando a API publicar, o schema passa para `src/contract`.
 */
const courseSchema = z.object({
  code: z.string(),
  name: z.string(),
  group: z.string(),
  schedule: z.string(),
  place: z.string(),
  hours: z.number(),
  nature: z.enum(['Obrigatória', 'Optativa', 'Complementar', 'Livre']),
  late: z.boolean(),
  blocks: z.array(z.object({ weekday: z.number(), start: z.string(), end: z.string() })),
});

export const sharedGradesSchema = z.object({
  term: z.string(),
  /** Nome completo, já pronto para exibir. */
  student: z.string(),
  /** ISO 8601: quando o link vence. */
  validUntil: z.string(),
  plans: z.array(
    z.object({
      letter: z.enum(['A', 'B', 'C']),
      description: z.string(),
      /** ISO 8601. */
      savedAt: z.string(),
      courses: z.array(courseSchema),
    }),
  ),
});
export type SharedGrades = z.infer<typeof sharedGradesSchema>;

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
