/** Grade de horário salva: o formato que a página recebe (turmas com blocos de dia e hora, como a API devolve). */
export type GradeBlock = {
  /** 2 segunda ... 7 sábado (como a API: 1 é domingo). */
  weekday: number;
  /** HH:mm, hora da Bahia. */
  start: string;
  end: string;
};

export type GradeCourse = {
  code: string;
  name: string;
  /** "02". */
  group: string;
  /** Código de horário do SIGAA ("24N12"). */
  schedule: string;
  place: string;
  hours: number;
  nature: 'Obrigatória' | 'Optativa' | 'Complementar' | 'Livre';
  late: boolean;
  blocks: GradeBlock[];
};

/** As grades salvas se chamam A, B e C (no máximo 3 por pessoa; a letra nova é a menor livre). */
export type GradeLetter = 'A' | 'B' | 'C';
export const GRADE_DESCRIPTION_MAX = 40;

export type GradePlan = {
  letter: GradeLetter;
  /** Texto curto (até 40 caracteres) para a pessoa lembrar o que difere nesta grade. */
  description: string;
  savedAt: string;
  courses: GradeCourse[];
};

/** "A · sem Cálculo" (ou só "A" sem descrição): o nome da grade na tela. */
export const planLabel = (plan: Pick<GradePlan, 'letter' | 'description'>) =>
  plan.description ? `${plan.letter} · ${plan.description}` : plan.letter;

export type GradeConflict = { weekday: number; start: string; end: string; codes: [string, string] };

export const WEEKDAY_SHORT: Record<number, string> = { 2: 'Seg', 3: 'Ter', 4: 'Qua', 5: 'Qui', 6: 'Sex', 7: 'Sáb' };

/** Onde duas turmas batem: horas em comum no mesmo dia. Encostar (uma termina quando a outra começa) não é bater. */
export function findConflicts(courses: readonly GradeCourse[]): GradeConflict[] {
  const out: GradeConflict[] = [];
  for (const [i, first] of courses.entries()) {
    for (const second of courses.slice(i + 1)) {
      for (const a of first.blocks) {
        for (const b of second.blocks) {
          if (a.weekday !== b.weekday) continue;
          const start = a.start > b.start ? a.start : b.start;
          const end = a.end < b.end ? a.end : b.end;
          if (start < end) out.push({ weekday: a.weekday, start, end, codes: [first.code, second.code] });
        }
      }
    }
  }
  return out;
}

export const totalHours = (courses: readonly GradeCourse[]) => courses.reduce((sum, c) => sum + c.hours, 0);

/** O que há só em cada grade e o que é comum a todas (por código de disciplina). */
export function diffPlans(plans: readonly GradePlan[]) {
  const sets = plans.map((p) => new Set(p.courses.map((c) => c.code)));
  const byCode = new Map(plans.flatMap((p) => p.courses.map((c) => [c.code, c] as const)));
  const common = [...(sets[0] ?? [])].filter((code) => sets.every((s) => s.has(code)));
  return {
    common: common.map((code) => byCode.get(code)!),
    only: plans.map((p) => p.courses.filter((c) => !sets.every((s) => s.has(c.code)))),
  };
}

/** Em ordem de dia da semana (e hora): quem começa antes na semana vem primeiro. Devolve também a posição original (a cor da turma segue ela). */
export const byFirstDay = (courses: readonly GradeCourse[]) =>
  courses
    .map((c, i) => [c, i] as const)
    .sort(([a], [b]) => {
      const first = (c: GradeCourse) => c.blocks.map((x) => `${x.weekday}${x.start}`).sort()[0] ?? '9';
      return first(a).localeCompare(first(b));
    });

/**
 * Número da cor de cada disciplina, estável: parte de uma conta feita do código (a mesma disciplina tem a mesma cor em
 * qualquer grade) e, se duas do conjunto caírem na mesma, a seguinte pega a próxima livre. Passe os códigos de todas as
 * grades da página para a cor não mudar ao trocar de grade. Com mais disciplinas que cores, repete.
 */
export function assignTones(codes: Iterable<string>, count: number): ReadonlyMap<string, number> {
  const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const used = new Set<number>();
  const out = new Map<string, number>();
  for (const code of [...new Set(codes)].sort()) {
    let i = hash(code) % count;
    for (let step = 0; step < count && used.has(i); step += 1) i = (i + 1) % count;
    used.add(i);
    out.set(code, i);
  }
  return out;
}
