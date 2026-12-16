/**
 * Abreviaturas de palavras de nomes de disciplina, para caber nos cartões.
 * Provisório: este dicionário é local à página. A ideia é ele vir da API (dicionário global, gerado das disciplinas já
 * importadas e ampliado a cada palavra nova); sem entrada para uma palavra, ela fica inteira e o CSS trunca.
 */
export type AbbreviationDictionary = Readonly<Record<string, string>>;

export const DEFAULT_ABBREVIATIONS: AbbreviationDictionary = {
  programação: 'Prog.',
  tecnologia: 'Tec.',
  materiais: 'Mat.',
  engenharia: 'Eng.',
  elétrica: 'Elét.',
  sistemas: 'Sist.',
  embarcados: 'Emb.',
  matemática: 'Mat.',
  computação: 'Comp.',
  introdução: 'Intro.',
  laboratório: 'Lab.',
  fundamentos: 'Fund.',
  administração: 'Adm.',
  desenvolvimento: 'Desenv.',
  organização: 'Org.',
  arquitetura: 'Arq.',
  estatística: 'Estat.',
  probabilidade: 'Prob.',
  informação: 'Inf.',
  comunicação: 'Com.',
  experimental: 'Exp.',
  aplicada: 'Apl.',
  avançada: 'Av.',
};

/** Troca palavra por palavra (sem diferenciar maiúsculas); o que não está no dicionário fica como veio. */
export function abbreviateName(name: string, dictionary: AbbreviationDictionary = DEFAULT_ABBREVIATIONS): string {
  return name
    .split(/(\s+)/)
    .map((part) => dictionary[part.toLowerCase()] ?? part)
    .join('');
}
