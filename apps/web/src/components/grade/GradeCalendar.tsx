import { createViewWeek } from '@schedule-x/calendar';
import { ScheduleXCalendar, useCalendarApp } from '@schedule-x/react';
import '@schedule-x/theme-default/dist/index.css';
import { color, courseTones } from '@ufba-app/tokens';
import 'temporal-polyfill/global';
import { useEffect, useMemo, useRef } from 'react';
import { abbreviateName } from './abbreviations';
import { findConflicts, type GradeCourse } from './gradeModel';
import './grade.css';

/** Semana de referência: a grade não tem datas, só dia da semana e hora. O dia 2 (segunda) cai nesta segunda-feira. */
const REFERENCE_MONDAY = '2027-03-15';
const TIME_ZONE = 'America/Bahia';

export const tones = courseTones.map((t) => ({ main: t.main, container: t.soft, onContainer: t.main }));


const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const pad = (n: number) => String(n).padStart(2, '0');
const HOUR_PX = 36;

/** A janela do calendário vem das turmas: uma hora de folga antes e depois (limites do dia: 06:00 a 23:00). */
function windowOf(all: readonly GradeCourse[], courses: readonly GradeCourse[]) {
  const blocks = all.flatMap((c) => c.blocks);
  const ownBlocks = courses.flatMap((c) => c.blocks);
  const first = Math.floor(Math.min(...blocks.map((b) => toMinutes(b.start))) / 60);
  const last = Math.ceil(Math.max(...blocks.map((b) => toMinutes(b.end))) / 60);
  const start = Math.max(Math.min(first - 1, 22), 6);
  const end = Math.min(Math.max(last + 1, start + 3), 23);
  const days = Math.max(5, ...blocks.map((b) => b.weekday - 1));
  /* Rótulos só nos horários em que uma turma começa ou termina (sem repetir, e sem dois colados). */
  const times = new Map<number, 'start' | 'end'>();
  for (const b of ownBlocks) {
    times.set(toMinutes(b.end), 'end');
  }
  for (const b of ownBlocks) {
    /* Fim de uma turma e início de outra no mesmo minuto: o rótulo fica abaixo da linha (dentro do bloco seguinte não cabe). */
    if (!times.has(toMinutes(b.start))) times.set(toMinutes(b.start), 'start');
  }
  type Mark = { minutes: number; kind: 'start' | 'end' };
  const spaced = (times: Map<number, 'start' | 'end'>) => {
    const out: Mark[] = [];
    for (const [minutes, kind] of [...times].sort((x, y) => x[0] - y[0])) {
      if (out.length > 0 && minutes - out[out.length - 1]!.minutes < 25) continue;
      out.push({ minutes, kind });
    }
    return out;
  };
  const marks = spaced(times);
  /* Com uma turma em foco, só os horários dela aparecem. */
  const byCourse = courses.map((c) => {
    const own = new Map<number, 'start' | 'end'>();
    for (const b of c.blocks) own.set(toMinutes(b.end), 'end');
    for (const b of c.blocks) if (!own.has(toMinutes(b.start))) own.set(toMinutes(b.start), 'start');
    return { code: c.code, marks: spaced(own) };
  });
  return { start, end, days, marks, byCourse };
}

const calendars = {
  ...Object.fromEntries(
    tones.map((t, i) => [`c${i}`, { colorName: `c${i}`, lightColors: { main: t.main, container: t.container, onContainer: t.onContainer } }]),
  ),
  ghost: { colorName: 'ghost', lightColors: { main: color.muted, container: color.page, onContainer: color.muted } },
  conflict: { colorName: 'conflict', lightColors: { main: color.danger, container: color.dangerSoft, onContainer: color.danger } },
};

function toEvents(courses: readonly GradeCourse[], toneIndex: ReadonlyMap<string, number>, ghost = false) {
  const conflicted = new Set(ghost ? [] : findConflicts(courses).flatMap((c) => c.codes));
  return courses.flatMap((course) =>
    course.blocks.map((block, j) => {
      const date = Temporal.PlainDate.from(REFERENCE_MONDAY).add({ days: block.weekday - 2 }).toString();
      return {
        id: `${ghost ? 'ghost-' : ''}${course.code}-${j}`,
        title: course.code,
        description: abbreviateName(course.name),
        location: conflicted.has(course.code) ? 'Choque' : course.place.split(' (')[0],
        start: Temporal.ZonedDateTime.from(`${date}T${block.start}:00[${TIME_ZONE}]`),
        end: Temporal.ZonedDateTime.from(`${date}T${block.end}:00[${TIME_ZONE}]`),
        calendarId: ghost ? 'ghost' : conflicted.has(course.code) ? 'conflict' : `c${toneIndex.get(course.code) ?? 0}`,
      };
    }),
  );
}

/** O cabeçalho do dia chega como texto (AAAA-MM-DD). A grade não tem datas: só o dia da semana. */
const EventBody = ({ calendarEvent }: { calendarEvent: { title?: string; location?: string; description?: string; calendarId?: string } }) => (
  <div className={`grade-ev grade-ev--${calendarEvent.calendarId ?? 'c0'}`} data-code={calendarEvent.calendarId === 'ghost' ? undefined : calendarEvent.title}>
    <b>{calendarEvent.title}</b>
    {calendarEvent.description && calendarEvent.calendarId !== 'ghost' && calendarEvent.location !== 'Choque' ? <span className="grade-ev__name">{calendarEvent.description}</span> : null}
    {calendarEvent.location && calendarEvent.calendarId !== 'ghost' && calendarEvent.location !== 'Choque' ? <span className="grade-ev__place">{calendarEvent.location}</span> : null}
  </div>
);

const WeekdayHeader = ({ date }: { date: string }) => (
  <span className="grade-calendar__weekday">{Temporal.PlainDate.from(date).toLocaleString('pt-BR', { weekday: 'short' }).replace('.', '')}</span>
);

const codeAt = (target: EventTarget | null) =>
  (target as HTMLElement | null)?.closest?.('.sx__time-grid-event')?.querySelector<HTMLElement>('[data-code]')?.dataset.code ?? null;

const NO_COURSES: readonly GradeCourse[] = [];

export type GradeFocus = {
  /** Turma clicada: muda a tela toda (esmaece as outras, mostra só os horários dela). */
  selected: string | null;
  /** Turma sob o mouse ou o foco: só uma borda discreta. */
  hovered: string | null;
  onHover: (code: string | null) => void;
  onSelect: (code: string | null) => void;
};

/** Liga o calendário aos cartões das turmas: `selected` e `hovered` vêm de fora. */
export function GradeCalendar({ courses, ghosts = NO_COURSES, toneIndex, focus }: { courses: readonly GradeCourse[]; ghosts?: readonly GradeCourse[]; toneIndex: ReadonlyMap<string, number>; focus: GradeFocus }) {
  const { selected: active, hovered, onHover, onSelect } = focus;
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    for (const el of root.current?.querySelectorAll<HTMLElement>('[data-code]') ?? []) {
      el.classList.toggle('grade-ev--on', active !== null && el.dataset.code === active);
      el.classList.toggle('grade-ev--dim', active !== null && el.dataset.code !== active);
      el.classList.toggle('grade-ev--hover', hovered !== null && el.dataset.code === hovered);
    }
    for (const el of root.current?.querySelectorAll<HTMLElement>('[data-scope]') ?? []) {
      el.classList.toggle('is-on', active !== null && el.dataset.scope === active);
      el.classList.toggle('is-off', active !== null && el.dataset.scope === 'base');
    }
  }, [active, hovered, courses]);
  const events = useMemo(() => [...toEvents(courses, toneIndex), ...toEvents(ghosts, toneIndex, true)], [courses, ghosts, toneIndex]);
  const win = useMemo(() => windowOf([...courses, ...ghosts], courses), [courses, ghosts]);
  const HourLabel = useMemo(
    () => ({ hour }: { hour: number | string }) => {
      const h = typeof hour === 'number' ? hour : Number(String(hour).slice(0, 2));
      return (
        <>
          {[{ scope: 'base', marks: win.marks }, ...win.byCourse.map((c) => ({ scope: c.code, marks: c.marks }))].flatMap(({ scope, marks }) =>
            marks
              .filter((m) => Math.floor(m.minutes / 60) === h)
              .map((m) => (
                <span
                  key={`${scope}-${m.minutes}`}
                  data-scope={scope}
                  className={`grade-calendar__mark grade-calendar__mark--${m.kind}${scope === 'base' ? '' : ' grade-calendar__mark--course'}`}
                  style={{ top: `${((m.minutes % 60) / 60) * 100}%` }}
                >
                  {pad(h)}:{pad(m.minutes % 60)}
                </span>
              )),
          )}
        </>
      );
    },
    [win],
  );
  const custom = useMemo(() => ({ weekGridDate: WeekdayHeader, weekGridHour: HourLabel, timeGridEvent: EventBody, headerContent: () => null }), [HourLabel]);
  const app = useCalendarApp({
    views: [createViewWeek()],
    defaultView: 'week',
    selectedDate: Temporal.PlainDate.from(REFERENCE_MONDAY),
    locale: 'pt-BR',
    timezone: TIME_ZONE,
    firstDayOfWeek: 1,
    isResponsive: false,
    dayBoundaries: { start: `${pad(win.start)}:00`, end: `${pad(win.end)}:00` },
    weekOptions: { nDays: win.days, gridHeight: (win.end - win.start) * HOUR_PX, gridStep: 60, eventWidth: 100, eventOverlap: false, timeAxisFormatOptions: { hour: '2-digit', minute: '2-digit' } },
    calendars,
    events,
  });
  return (
    <div
      ref={root}
      className="grade-calendar"
      role="group"
      aria-label="Calendário semanal da grade"
      onMouseOver={(e) => onHover(codeAt(e.target))}
      onMouseLeave={() => onHover(null)}
      onFocus={(e) => onHover(codeAt(e.target))}
      onBlur={() => onHover(null)}
      onClick={(e) => {
        const code = codeAt(e.target);
        onSelect(code === active ? null : code);
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const code = codeAt(e.target);
        if (code) {
          e.preventDefault();
          onSelect(code === active ? null : code);
        }
      }}
    >
      <ScheduleXCalendar calendarApp={app} customComponents={custom} />
    </div>
  );
}
