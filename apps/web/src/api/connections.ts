import { moodleStartSchema, sigaaLaunchSchema, type MoodleStart, type SigaaLaunch } from '../contract';
import { apiUrl, request } from './client';

/**
 * A senha do SIGAA vai direto do navegador para a API (nunca por proxy nem servidor do web).
 * De propósito não usamos `useMutation`: ele guardaria a senha nas variáveis da mutação, em memória.
 */
export function connectSigaa(credentials: { login: string; password: string }): Promise<void> {
  return request('/connections/sigaa', { method: 'POST', body: credentials });
}

/**
 * POST /connections/sigaa/launch (200 `{ launchUrl }`). A URL é de USO ÚNICO e vale 30 s: peça NA HORA do clique, nunca
 * antes. Erros: 409 `source_not_connected` (SIGAA fechado ou trancado nesta sessão) e 429 `too_many_attempts` (6 por 10
 * minutos). Quem chama abre `launchUrl` numa navegação de página inteira (`src/lib/openSigaa.ts`); nunca `fetch`.
 */
export function launchSigaa(): Promise<SigaaLaunch> {
  return request('/connections/sigaa/launch', { method: 'POST', body: {}, schema: sigaaLaunchSchema });
}

/** DELETE /connections/sigaa (204, sem corpo). */
export function disconnectSigaa(): Promise<void> {
  return request('/connections/sigaa', { method: 'DELETE' });
}

/**
 * POST /connections/siasb (204). Só a senha: a matrícula vem do perfil, a API nunca a pede à mão. A senha vai direto do
 * navegador para a API, é usada uma vez para entrar no SIASB e não fica guardada. Mesmo cuidado do SIGAA: sem
 * `useMutation`, que guardaria a senha nas variáveis da mutação. Erros: 422 `siasb_credentials_rejected`, 422
 * `siasb_password_migration_required` (senha antiga: entrar uma vez no SIASB), 503 `siasb_unavailable`, 429
 * `too_many_attempts` (5 em 10 minutos).
 */
export function connectSiasb(password: string): Promise<void> {
  return request('/connections/siasb', { method: 'POST', body: { password } });
}

/** DELETE /connections/siasb (204, sem corpo). O vínculo com a matrícula fica. */
export function disconnectSiasb(): Promise<void> {
  return request('/connections/siasb', { method: 'DELETE' });
}

/** DELETE /connections/moodle (204, sem corpo). */
export function disconnectMoodle(): Promise<void> {
  return request('/connections/moodle', { method: 'DELETE' });
}

export function startMoodle(): Promise<MoodleStart> {
  return request('/connections/moodle/start', { method: 'POST', body: {}, schema: moodleStartSchema });
}

export function captureMoodle(link: string): Promise<void> {
  return request('/connections/moodle', { method: 'POST', body: { link } });
}

export function removeClassroomAccount(email: string): Promise<void> {
  return request(`/connections/classroom/${encodeURIComponent(email)}`, { method: 'DELETE' });
}

/** DELETE /connections/gmail (204, sem corpo). */
export function disconnectGmail(): Promise<void> {
  return request('/connections/gmail', { method: 'DELETE' });
}

/** Navegação de página inteira (não é fetch): a API leva ao Google e volta para /connections. */
export function gmailStartUrl(): string {
  return apiUrl('/connections/gmail/start');
}

export type ClassroomApp = 'ufba' | 'guest';

/** Navegação de página inteira (não é fetch): a API leva ao Google e volta para /connections. */
export function classroomStartUrl(app: ClassroomApp): string {
  return apiUrl(`/connections/classroom/start?app=${app}`);
}
