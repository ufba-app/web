import { describe, expect, it } from 'vitest';
import { assignTones, byFirstDay, findConflicts, planLabel, totalHours, type GradeCourse } from './gradeModel';

const course = (code: string, blocks: GradeCourse['blocks'], hours = 60): GradeCourse => ({
  code, name: code, group: '01', schedule: 'x', place: 'PAF I', hours, nature: 'Obrigatória', late: false, blocks,
});

describe('findConflicts', () => {
  it('acha o horário em comum no mesmo dia', () => {
    const a = course('A1', [{ weekday: 2, start: '18:30', end: '20:20' }]);
    const b = course('B1', [{ weekday: 2, start: '20:00', end: '22:00' }]);
    expect(findConflicts([a, b])).toEqual([{ weekday: 2, start: '20:00', end: '20:20', codes: ['A1', 'B1'] }]);
  });
  it('encostar (um termina quando o outro começa) não é choque', () => {
    const a = course('A1', [{ weekday: 2, start: '18:30', end: '20:20' }]);
    const b = course('B1', [{ weekday: 2, start: '20:20', end: '22:10' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });
  it('dias diferentes não batem', () => {
    const a = course('A1', [{ weekday: 2, start: '18:30', end: '20:20' }]);
    const b = course('B1', [{ weekday: 3, start: '18:30', end: '20:20' }]);
    expect(findConflicts([a, b])).toEqual([]);
  });
});

describe('byFirstDay', () => {
  it('ordena pelo primeiro dia e hora, guardando a posição original', () => {
    const qui = course('QUI', [{ weekday: 5, start: '08:00', end: '10:00' }]);
    const segTarde = course('SEGT', [{ weekday: 2, start: '14:00', end: '16:00' }]);
    const segManha = course('SEGM', [{ weekday: 2, start: '08:00', end: '10:00' }]);
    expect(byFirstDay([qui, segTarde, segManha]).map(([c, i]) => [c.code, i])).toEqual([['SEGM', 2], ['SEGT', 1], ['QUI', 0]]);
  });
});

describe('assignTones', () => {
  it('dá a mesma cor à mesma disciplina em qualquer ordem', () => {
    const one = assignTones(['MATA61', 'ENGD33', 'ENGA47'], 8);
    const two = assignTones(['ENGA47', 'MATA61', 'ENGD33'], 8);
    expect([...one]).toEqual([...two]);
  });
  it('não repete cor enquanto houver cor livre', () => {
    const codes = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((l) => `X${l}${l}`);
    expect(new Set(assignTones(codes, 8).values()).size).toBe(8);
  });
  it('com mais disciplinas que cores, repete sem quebrar', () => {
    const codes = Array.from({ length: 12 }, (_, i) => `D${i}`);
    expect(assignTones(codes, 8).size).toBe(12);
  });
});

describe('planLabel e totalHours', () => {
  it('junta letra e descrição', () => {
    expect(planLabel({ letter: 'B', description: 'sem Cálculo' })).toBe('B · sem Cálculo');
    expect(planLabel({ letter: 'A', description: '' })).toBe('A');
  });
  it('soma as horas', () => {
    expect(totalHours([course('A', [], 30), course('B', [], 60)])).toBe(90);
  });
});
