import { color } from './color';

/**
 * Cores para distinguir disciplinas numa grade (calendário, cartões, imagem): `main` é o texto e o traço, `soft` o fundo.
 * Oito pares, todos com contraste AA (main sobre soft e sobre branco); o vermelho fica de fora, é só de choque/erro.
 */
export const courseTones = [
  { main: color.accent, soft: color.surfaceSoft },
  { main: color.warning, soft: color.warningSoft },
  { main: color.success, soft: color.successSoft },
  { main: color.muted, soft: color.page },
  { main: '#0b6b6b', soft: '#def4f3' },
  { main: '#6b3fa0', soft: '#efe6fa' },
  { main: '#a1275f', soft: '#fbe6ef' },
  { main: '#5b6b0d', soft: '#f0f4d4' },
] as const;
