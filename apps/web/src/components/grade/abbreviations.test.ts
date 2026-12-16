import { describe, expect, it } from 'vitest';
import { abbreviateName } from './abbreviations';

describe('abbreviateName', () => {
  it('abrevia só as palavras do dicionário e mantém o resto', () => {
    expect(abbreviateName('Programação em Tempo Real para Sistemas Embarcados')).toBe('Prog. em Tempo Real para Sist. Emb.');
  });
  it('não diferencia maiúsculas e deixa palavra desconhecida inteira', () => {
    expect(abbreviateName('PROGRAMAÇÃO Quântica', { programação: 'Prog.' })).toBe('Prog. Quântica');
  });
});
