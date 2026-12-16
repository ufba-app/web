import { Button, Notice } from '@ufba-app/web-ui';
import { notify } from '../../lib/notify';
import { ToastHost } from '../ToastHost';
import { useEffect, useMemo, useRef, useState } from 'react';
import { GradeCalendar, tones, type GradeFocus } from './GradeCalendar';
import { assignTones, byFirstDay, findConflicts, planLabel, totalHours, WEEKDAY_SHORT, type GradeCourse, type GradePlan } from './gradeModel';
import { abbreviateName } from './abbreviations';
import './grade.css';

export type GradeCompareProps = {
  /** "2027.1". */
  term: string;
  /** Como a pessoa aparece na página e na imagem (a API decide o formato, ex.: "André Júnior"). */
  student?: string;
  plans: readonly GradePlan[];
  /** Quando o link de visualização vence (texto já formatado). */
  linkValidUntil: string;
};


/** Resumo numa linha só: horas, disciplinas e choques. */
function Summary({ plan }: { plan: GradePlan }) {
  const conflicts = findConflicts(plan.courses);
  return (
    <p className="grade-summary">
      <span>{totalHours(plan.courses)} h</span>
      <span>{plan.courses.length} disciplinas</span>
      {conflicts.length === 0 ? (
        <span className="grade-summary__ok">Sem choques</span>
      ) : (
        <span className="grade-summary__bad">{conflicts.length === 1 ? '1 choque' : `${conflicts.length} choques`}</span>
      )}
    </p>
  );
}

/** Dias da turma como rótulos: até 2 aparecem todos; com 3 ou mais, o primeiro e "+N" (os dias completos ficam no title). */
function CourseDays({ days }: { days: readonly string[] }) {
  const compact = days.length > 2;
  return (
    <span className="grade-tile__days" title={days.join(', ')}>
      {(compact ? days.slice(0, 1) : days).map((d) => <span key={d}>{d}</span>)}
      {compact ? <span className="grade-tile__more" aria-label={`mais ${days.length - 1} dias`}>+{days.length - 1}</span> : null}
    </span>
  );
}

/** Carga horária em até 4 tracinhos (cada 30 h preenche um): dá a noção de tamanho sem ler o número. */
function HoursMeter({ hours }: { hours: number }) {
  const filled = Math.min(4, Math.max(1, Math.ceil(hours / 30)));
  return (
    <span className="grade-hours" role="img" aria-label={`${hours} horas`}>
      <span className="grade-hours__value">{hours} h</span>
      <span className="grade-meter" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => <span key={n} className={n <= filled ? 'is-full' : undefined} />)}
      </span>
    </span>
  );
}

const courseDays = (c: GradeCourse) => [...new Set(c.blocks.map((b) => b.weekday))].sort().map((d) => WEEKDAY_SHORT[d] ?? '');

/** As turmas como carrossel horizontal: um cartão por turma, na cor do calendário, com rolagem lateral. */
/** Foco ligado entre calendário e cartões: passar o mouse só marca com borda; clicar seleciona (Esc ou novo clique limpa). */
function useGradeFocus(): GradeFocus {
  const [selected, onSelect] = useState<string | null>(null);
  const [hovered, onHover] = useState<string | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onSelect(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return { selected, hovered, onHover, onSelect };
}

function Chevron({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={direction === 'left' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

function CourseList({ courses, focus, toneIndex, onlyHere }: { courses: readonly GradeCourse[]; focus: GradeFocus; toneIndex: ReadonlyMap<string, number>; onlyHere?: ReadonlySet<string> }) {
  const active = focus.selected;
  const deck = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (active) deck.current?.querySelector(`[data-code="${active}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [active]);
  const [edges, setEdges] = useState({ prev: false, next: false });
  useEffect(() => {
    const el = deck.current;
    if (!el) return undefined;
    const update = () => setEdges({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [courses]);
  const page = (direction: 1 | -1) => deck.current?.scrollBy({ left: direction * deck.current.clientWidth * 0.8, behavior: 'smooth' });
  const conflicted = new Set(findConflicts(courses).flatMap((c) => c.codes));
  return (
    <div className="grade-carousel">
    {edges.prev ? (
      <button type="button" className="grade-carousel__nav grade-carousel__nav--prev" aria-label="Turmas anteriores" onClick={() => page(-1)}>
        <Chevron direction="left" />
      </button>
    ) : null}
    {edges.next ? (
      <button type="button" className="grade-carousel__nav grade-carousel__nav--next" aria-label="Próximas turmas" onClick={() => page(1)}>
        <Chevron direction="right" />
      </button>
    ) : null}
    <ul ref={deck} className="grade-deck" aria-label="Turmas da grade">
      {byFirstDay(courses).map(([c]) => (
        <li
          key={c.code}
          data-code={c.code}
          className={`${conflicted.has(c.code) ? 'grade-tile grade-tile--conflict' : `grade-tile grade-tile--${toneIndex.get(c.code) ?? 0}`}${active === c.code ? ' grade-tile--on' : ''}${focus.hovered === c.code ? ' grade-tile--hover' : ''}`}
          role="button"
          tabIndex={0}
          aria-pressed={active === c.code}
          onPointerEnter={(e) => e.pointerType === 'mouse' && focus.onHover(c.code)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && focus.onHover(null)}
          onFocus={() => focus.onHover(c.code)}
          onBlur={() => focus.onHover(null)}
          onClick={() => focus.onSelect(active === c.code ? null : c.code)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              focus.onSelect(active === c.code ? null : c.code);
            }
          }}
        >
          <span className="grade-tile__head">
            <span className="grade-tile__code">{c.code}</span>
            <HoursMeter hours={c.hours} />
          </span>
          <span className="grade-tile__name" title={c.name}>{abbreviateName(c.name)}</span>
          <span className="grade-tile__meta">
            Turma {c.group} · {c.place.split(' (')[0]}
            {onlyHere?.has(c.code) ? <b className="grade-tile__diff"> · só nesta grade</b> : null}
          </span>
          <span className="grade-tile__foot">
            <CourseDays days={courseDays(c)} />
            <span className="grade-tile__nature">{c.nature}</span>
          </span>
        </li>
      ))}
    </ul>
    </div>
  );
}

function ConflictNotice({ plan }: { plan: GradePlan }) {
  const conflicts = findConflicts(plan.courses);
  if (conflicts.length === 0) return null;
  const names = new Map(plan.courses.map((c) => [c.code, c.name]));
  return (
    <Notice tone="danger">
      {conflicts.map((c) => `${WEEKDAY_SHORT[c.weekday]} ${c.start} às ${c.end}: ${names.get(c.codes[0])} e ${names.get(c.codes[1])}`).join('; ')}
    </Notice>
  );
}

/** O corpo da página (igual com uma ou várias grades): turmas em cima, calendário embaixo. `others` são as outras grades, para comparar. */
function PlanView({ plan, others, toneIndex }: { plan: GradePlan; others: readonly GradePlan[]; toneIndex: ReadonlyMap<string, number> }) {
  const focus = useGradeFocus();
  /* Memoizado: o calendário recria suas peças se `ghosts` mudar de identidade a cada render (o hover renderiza muito). */
  const { ghosts, onlyHere } = useMemo(() => {
    const mine = new Set(plan.courses.map((c) => c.code));
    return {
      ghosts: [...new Map(others.flatMap((p) => p.courses).filter((c) => !mine.has(c.code)).map((c) => [c.code, c] as const)).values()],
      onlyHere: others.length > 0 ? new Set(plan.courses.filter((c) => others.some((p) => !p.courses.some((o) => o.code === c.code))).map((c) => c.code)) : undefined,
    };
  }, [plan, others]);
  return (
    <>
      <ConflictNotice plan={plan} />
      <section className="grade-surface grade-col" aria-label={`Grade ${planLabel(plan)}`}>
        <CourseList courses={plan.courses} focus={focus} toneIndex={toneIndex} onlyHere={onlyHere} />
        <GradeCalendar key={plan.letter} courses={plan.courses} ghosts={ghosts} toneIndex={toneIndex} focus={focus} />
        {ghosts.length > 0 ? <p className="grade-legend">Tracejado: {ghosts.map((c) => c.code).join(', ')}, que só {ghosts.length === 1 ? 'está' : 'estão'} em {others.length === 1 ? 'outra grade' : 'outras grades'}.</p> : null}
      </section>
    </>
  );
}

/** Troca de grade: as abas ficam no topo e o resto da página não muda. */
function PlanTabs({ plans, current, onChange }: { plans: readonly GradePlan[]; current: number; onChange: (index: number) => void }) {
  return (
    <div className="grade-tabs" role="tablist" aria-label="Grades salvas">
      {plans.map((p, i) => (
        <button key={p.letter} type="button" role="tab" aria-selected={i === current} className="grade-tab" title={planLabel(p)} onClick={() => onChange(i)}>
          {planLabel(p)}
        </button>
      ))}
    </div>
  );
}

/** A página das grades salvas (aberta pelo link de visualização). */
/** Compartilhar: gera a imagem da grade na hora (sem link) e entrega pela folha de compartilhar, área de transferência ou arquivo. */
function ShareButton({ plan, term, student, toneIndex }: { plan: GradePlan; term: string; student?: string; toneIndex: ReadonlyMap<string, number> }) {
  const [busy, setBusy] = useState(false);
  const share = async () => {
    setBusy(true);
    try {
      const { renderGradeImage, shareGradeImage } = await import('./shareImage');
      const blob = await renderGradeImage(plan, term, student, toneIndex);
      const result = await shareGradeImage(blob, `grade-${term}.png`, `Grade ${planLabel(plan)} (${term})`);
      if (result === 'copied') notify.success('Imagem copiada. É só colar na conversa.');
      if (result === 'downloaded') notify.info('Imagem baixada.');
    } catch {
      notify.error('Não deu para gerar a imagem. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant="outline" size="sm" onPress={share} isDisabled={busy} className="grade-share">
      {busy ? 'Gerando…' : 'Compartilhar imagem'}
    </Button>
  );
}

export function GradeCompare({ term, student, plans, linkValidUntil }: GradeCompareProps) {
  const [current, setCurrent] = useState(0);
  const plan = plans[current] ?? plans[0];
  /* Cor por disciplina, a mesma em todas as grades da página. */
  const toneIndex = useMemo(() => assignTones(plans.flatMap((p) => p.courses.map((c) => c.code)), tones.length), [plans]);
  const others = useMemo(() => plans.filter((p) => p !== plan), [plans, plan]);
  const many = plans.length > 1;
  if (!plan) return null;
  return (
    <main className="grade-page grade-page--fit">
      <ToastHost />
      <header className="grade-head">
        {student ? <p className="grade-head__student">{student}</p> : null}
        <h1>{many ? `Suas grades para ${term}` : `Sua grade para ${term}`}</h1>
        <div className="grade-head__meta">
          {many ? null : <span className="grade-head__label">Grade {planLabel(plan)}</span>}
          <Summary plan={plan} />
          <span>Salva em {plan.savedAt}</span>
          <ShareButton plan={plan} term={term} student={student} toneIndex={toneIndex} />
        </div>
        {many ? <PlanTabs plans={plans} current={current} onChange={setCurrent} /> : null}
      </header>
      <PlanView plan={plan} others={others} toneIndex={toneIndex} />
      <p className="grade-note">
        Link válido até {linkValidUntil}. Dados do SIGAA copiados ao salvar: confira antes de se matricular.
      </p>
    </main>
  );
}
