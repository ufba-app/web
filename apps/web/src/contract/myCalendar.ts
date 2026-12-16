import { z } from 'zod/mini';

/**
 * O calendário do Painel (GET /me/calendar?from=AAAA-MM-DD&to=AAAA-MM-DD; api#61 e #64): tudo o que a pessoa tem em cada
 * dia, JÁ compilado pela API, para o web só desenhar. Spec: dev/ufba/handoffs/painel-calendario-rota.md.
 *
 * DECISÃO DO ANDRÉ: entram feriados e dias sem aula e os PERÍODOS do calendário acadêmico da UFBA que o aluno de graduação usa
 * (`academic`: matrícula, trancamento...; a API filtra e dá o nome curto), AULAS (recorrência do SIGAA, nunca em
 * dia sem aula), PRAZOS e PROVAS do SIGAA e sessões da clínica (SIASB). NÃO há prazos nem provas do Moodle e do
 * Classroom: `source` é só `sigaa`|`siasb`.
 *
 * Como a API entrega:
 *  - aula (`class`): início e fim, sala em `place`.
 *  - prova (`exam`, fonte `sigaa`): `startsAt` = o horário e `endsAt` nulo. Prova sem hora vem `T00:00:00-03:00`: 00:00 é
 *    "sem hora marcada". `place` vem "SIGAA".
 *  - prazo (`deadline`, fonte `sigaa`): `endsAt` = o PRAZO e `startsAt` nulo. `place` vem "SIGAA".
 *  - prova e prazo aparecem MESMO em dia de feriado (que não mostra aulas); só de hoje em diante (meses passados sem
 *    prazos) e só de turmas com Turma Virtual.
 *  - sessão da clínica (`session`, fonte `siasb`): só para quem tem o SIASB conectado, só as marcadas, com título fixo
 *    ("Sessão na clínica") e sem dado de paciente.
 *  - `courseCode` pode vir `null`.
 *  - intervalo máximo de 62 dias (fora disso, 400).
 *
 * Datas em AAAA-MM-DD e horas em ISO, todas em America/Bahia. Os textos vêm como TEXTO.
 */

export const calendarSourceSchema = z.enum(['sigaa', 'siasb']);
export type CalendarSource = z.infer<typeof calendarSourceSchema>;

/** De onde vem o item: as fontes conectadas e `academic` (o calendário acadêmico da UFBA, que não é uma fonte conectada). */
export const calendarItemSourceSchema = z.enum(['sigaa', 'siasb', 'academic']);

export const calendarItemSchema = z.object({
  id: z.string(),
  /**
   * A API classifica. `class` = aula; `deadline` = prazo; `exam` = prova (as três do SIGAA); `session` = clínica (SIASB);
   * `academic` = período do calendário acadêmico que interessa ao aluno de graduação (matrícula, trancamento, início e fim do semestre).
   */
  kind: z.enum(['class', 'deadline', 'exam', 'session', 'academic']),
  source: calendarItemSourceSchema,
  title: z.string(),
  courseName: z.nullable(z.string()),
  courseCode: z.nullable(z.string()),
  /** Início da aula, da prova (00:00 = sem hora marcada) ou da sessão. Prazo não tem. */
  startsAt: z.nullable(z.string()),
  /** Fim da aula ou da sessão, ou o PRAZO. Prova não tem. */
  endsAt: z.nullable(z.string()),
  /** Sala ou local ("Lab. 2", "SIGAA"). */
  place: z.nullable(z.string()),
  /**
   * Só `academic`: o período inteiro (AAAA-MM-DD), sem horário. Com `band` há um item por dia do período e a tela o desenha como faixa
   * contínua; sem `band`, um período de vários dias traz só o primeiro e o último dia.
   */
  period: z.optional(z.object({ start: z.string(), end: z.string(), band: z.boolean() })),
});
export type CalendarItem = z.infer<typeof calendarItemSchema>;

export const myCalendarSchema = z.object({
  from: z.string(),
  to: z.string(),
  /** Semestre vigente que cobre o intervalo; `null` sem calendário acadêmico publicado. */
  term: z.nullable(z.string()),
  /** Só os dias que têm algo (item ou feriado). */
  days: z.array(
    z.object({
      date: z.string(),
      /** Feriado ou dia sem aula, já resolvido pela API. Nesses dias não há aulas (`class`). */
      nonTeaching: z.nullable(z.object({ name: z.string() })),
      items: z.array(calendarItemSchema),
    }),
  ),
  /** Cada fonte que alimentou o calendário e como foi. Uma que falhou não derruba o resto. */
  sources: z.array(
    z.object({
      source: calendarSourceSchema,
      status: z.enum(['ok', 'failed', 'reconnect_required']),
      /** De quando é a leitura do SIGAA mostrada (só quando a agenda vem da cópia guardada na API). */
      readAt: z.optional(z.string()),
    }),
  ),
});
export type MyCalendar = z.infer<typeof myCalendarSchema>;
