import { z } from 'zod/mini';

/**
 * Grades salvas abertas por link assinado, sem login: `GET /shared-grades/{token}` (200; 404 `not_found` para token
 * inválido, 410 `link_expired` para link vencido, 48 h). Tudo é cópia dos dados públicos de oferta tirada ao salvar.
 * `plans` vazio = nenhuma grade salva (ou todas expiraram); nesse caso `term` vem vazio. `hours` é 0 quando a carga
 * não é conhecida. Datas em ISO 8601; `weekday` 2 (segunda) a 7 (sábado); `start`/`end` em HH:mm, hora da Bahia.
 */
export const sharedGradeCourseSchema = z.object({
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
  validUntil: z.string(),
  plans: z.array(
    z.object({
      letter: z.enum(['A', 'B', 'C']),
      /** Até 40 caracteres. */
      description: z.string(),
      savedAt: z.string(),
      courses: z.array(sharedGradeCourseSchema),
    }),
  ),
});
export type SharedGrades = z.infer<typeof sharedGradesSchema>;
