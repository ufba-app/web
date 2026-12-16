import { color, font } from '@ufba-app/tokens';
import { abbreviateName } from './abbreviations';
import { tones } from './GradeCalendar';
import { assignTones, byFirstDay, findConflicts, planLabel, totalHours, WEEKDAY_SHORT, type GradeCourse, type GradePlan } from './gradeModel';

/** A imagem de compartilhamento: desenhada em canvas a partir dos dados (não é uma foto da tela), então sai completa e igual em qualquer tela. */
const WIDTH = 1080;
const PAD = 48;
const GUTTER = 64;
const HOUR_PX = 64;
const HEAD_H = 44;

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

export async function renderGradeImage(plan: GradePlan, term: string, student?: string, toneIndexIn?: ReadonlyMap<string, number>): Promise<Blob> {
  const toneIndex = toneIndexIn ?? assignTones(plan.courses.map((c) => c.code), tones.length);
  await document.fonts.ready;
  const courses = plan.courses;
  const blocks = courses.flatMap((c) => c.blocks);
  const first = Math.floor(Math.min(...blocks.map((b) => toMinutes(b.start))) / 60);
  const last = Math.ceil(Math.max(...blocks.map((b) => toMinutes(b.end))) / 60);
  const startH = Math.max(Math.min(first - 1, 22), 6);
  const endH = Math.min(Math.max(last + 1, startH + 3), 23);
  const days = Math.max(5, ...blocks.map((b) => b.weekday - 1));
  const conflicted = new Set(findConflicts(courses).flatMap((c) => c.codes));

  const top = student ? 30 : 0;
  const calTop = PAD + 118 + top;
  const calH = HEAD_H + (endH - startH) * HOUR_PX;
  const legendTop = calTop + calH + 36;
  const rowH = 44;
  const height = legendTop + courses.length * rowH + 72;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas indisponível');

  ctx.fillStyle = color.background;
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.textBaseline = 'alphabetic';

  /* quem é: aparece em cima do título */
  if (student) {
    ctx.fillStyle = color.muted;
    ctx.font = `800 24px ${font.body}`;
    ctx.fillText(fit(ctx, student, WIDTH - PAD * 2), PAD, PAD + 22);
  }

  /* título e resumo */
  ctx.fillStyle = color.foreground;
  ctx.font = `800 40px ${font.display}`;
  ctx.fillText(fit(ctx, `Grade ${planLabel(plan)}`, WIDTH - PAD * 2), PAD, PAD + 36 + top);
  ctx.fillStyle = color.muted;
  ctx.font = `600 22px ${font.body}`;
  ctx.fillText(`${term}  ·  ${totalHours(courses)} h  ·  ${courses.length} disciplinas  ·  ${conflicted.size ? 'Com choque' : 'Sem choques'}`, PAD, PAD + 76 + top);

  /* calendário */
  const gridX = PAD + GUTTER;
  const colW = (WIDTH - PAD - gridX) / days;
  const yOf = (minutes: number) => calTop + HEAD_H + ((minutes - startH * 60) / 60) * HOUR_PX;
  ctx.strokeStyle = color.border;
  ctx.lineWidth = 1;
  ctx.fillStyle = color.muted;
  ctx.font = `800 20px ${font.body}`;
  ctx.textAlign = 'center';
  for (let d = 0; d < days; d += 1) ctx.fillText(WEEKDAY_SHORT[d + 2] ?? '', gridX + d * colW + colW / 2, calTop + 28);
  ctx.textAlign = 'left';
  for (let h = startH; h <= endH; h += 1) {
    const y = Math.round(yOf(h * 60)) + 0.5;
    ctx.beginPath();
    ctx.moveTo(gridX, y);
    ctx.lineTo(WIDTH - PAD, y);
    ctx.stroke();
  }
  for (let d = 1; d < days; d += 1) {
    const x = Math.round(gridX + d * colW) + 0.5;
    ctx.beginPath();
    ctx.moveTo(x, calTop + HEAD_H);
    ctx.lineTo(x, calTop + calH);
    ctx.stroke();
  }
  ctx.strokeStyle = color.cardBorder;
  ctx.beginPath();
  ctx.moveTo(gridX, calTop + HEAD_H + 0.5);
  ctx.lineTo(WIDTH - PAD, calTop + HEAD_H + 0.5);
  ctx.stroke();

  /* horários de início e fim das turmas, na lateral, sem dois colados */
  const marks = [...new Set(blocks.flatMap((b) => [toMinutes(b.start), toMinutes(b.end)]))].sort((a, b) => a - b);
  let lastMark = -999;
  ctx.fillStyle = color.muted;
  ctx.font = `700 18px ${font.body}`;
  ctx.textAlign = 'right';
  for (const m of marks) {
    if (m - lastMark < 25) continue;
    lastMark = m;
    ctx.fillText(stamp(m), gridX - 12, yOf(m) + 6);
  }
  ctx.textAlign = 'left';

  /* blocos */
  courses.forEach((course) => {
    const tone = tones[toneIndex.get(course.code) ?? 0] ?? tones[0]!;
    const isClash = conflicted.has(course.code);
    const main = isClash ? color.danger : tone.onContainer;
    const bg = isClash ? color.dangerSoft : tone.container;
    for (const b of course.blocks) {
      const x = gridX + (b.weekday - 2) * colW + 4;
      const y = yOf(toMinutes(b.start)) + 2;
      const w = colW - 8;
      const h = yOf(toMinutes(b.end)) - y - 2;
      roundRect(ctx, x, y, w, h, 12);
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = main;
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = main;
      ctx.font = `800 20px ${font.body}`;
      ctx.fillText(course.code, x + 12, y + 28);
      if (!isClash && h > 80) {
        ctx.font = `700 17px ${font.body}`;
        ctx.fillText(fit(ctx, abbreviateName(course.name), w - 24), x + 12, y + 52);
      }
      if (!isClash && h > 104) {
        ctx.globalAlpha = 0.85;
        ctx.font = `600 16px ${font.body}`;
        ctx.fillText(fit(ctx, course.place.split(' (')[0] ?? '', w - 24), x + 12, y + 74);
        ctx.globalAlpha = 1;
      }
    }
  });

  /* legenda: uma linha por turma */
  ctx.lineWidth = 1;
  const byDay = (c: GradeCourse) => [...new Set(c.blocks.map((b) => b.weekday))].sort().map((d) => WEEKDAY_SHORT[d]).join(' · ');
  /* Nomes alinhados: a coluna do código tem a largura do maior código. */
  ctx.font = `800 22px ${font.body}`;
  const codeW = Math.max(...courses.map((c) => ctx.measureText(c.code).width));
  byFirstDay(courses).forEach(([course], row) => {
    const tone = tones[toneIndex.get(course.code) ?? 0] ?? tones[0]!;
    const main = conflicted.has(course.code) ? color.danger : tone.onContainer;
    const y = legendTop + row * rowH;
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.arc(PAD + 8, y + 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `800 22px ${font.body}`;
    ctx.fillText(course.code, PAD + 28, y + 22);
    ctx.fillStyle = color.foreground;
    ctx.font = `600 22px ${font.body}`;
    ctx.fillText(fit(ctx, abbreviateName(course.name), WIDTH - PAD * 2 - 28 - codeW - 300), PAD + 28 + codeW + 14, y + 22);
    ctx.fillStyle = color.muted;
    ctx.textAlign = 'right';
    ctx.fillText(`${byDay(course)}  ·  ${course.hours} h`, WIDTH - PAD, y + 22);
    ctx.textAlign = 'left';
  });

  /* rodapé */
  ctx.fillStyle = color.muted;
  ctx.font = `600 18px ${font.body}`;
  ctx.fillText(`Salva em ${plan.savedAt}`, PAD, height - 32);
  ctx.textAlign = 'right';
  ctx.font = `800 20px ${font.display}`;
  ctx.fillStyle = color.accent;
  ctx.fillText('ufba.app', WIDTH - PAD, height - 32);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('sem imagem'))), 'image/png'));
}

export type ShareResult = 'shared' | 'copied' | 'downloaded' | 'cancelled';

/** Entrega a imagem: folha de compartilhar do aparelho, senão área de transferência, senão baixa o arquivo. */
export async function shareGradeImage(blob: Blob, fileName: string, title: string): Promise<ShareResult> {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (error) {
      if ((error as DOMException).name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return 'copied';
  } catch {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  }
}
