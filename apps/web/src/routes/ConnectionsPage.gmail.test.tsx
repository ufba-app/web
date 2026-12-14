import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { Me } from '../contract';
import { meFixture, OK_HEALTH } from '../contract/fixtures';
import { mockLocationAssign, renderApp } from '../test/render';
import { API, server } from '../test/server';

const withGmail = (gmail: Me['connections']['gmail']): Me => {
  const base = meFixture();
  return { ...base, connections: { ...base.connections, gmail } };
};
const serve = (me: Me) => server.use(http.get(`${API}/me`, () => HttpResponse.json(me)));

describe('/connections · Gmail', () => {
  it('oculto quando a API não oferece', async () => {
    serve(meFixture());
    renderApp('/connections');
    await screen.findByRole('heading', { level: 1, name: 'Conexões' });
    expect(screen.queryByText('Gmail')).not.toBeInTheDocument();
  });

  it('desconectado: Conectar leva à API (página inteira)', async () => {
    serve(withGmail({ offered: true, status: 'disconnected', account: null, health: null }));
    const assign = mockLocationAssign();
    renderApp('/connections');
    await userEvent.click(await screen.findByRole('button', { name: 'Conectar' }));
    expect(assign).toHaveBeenCalledWith(expect.stringContaining('/connections/gmail/start'));
  });

  it('conectado: mostra a conta e desconecta com confirmação', async () => {
    let deleted = false;
    serve(withGmail({ offered: true, status: 'connected', account: 'marina.costa@ufba.br', health: OK_HEALTH }));
    server.use(
      http.delete(`${API}/connections/gmail`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/connections');
    await userEvent.click(await screen.findByRole('button', { name: 'Desconectar o Gmail' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Desconectar' }));
    await vi.waitFor(() => expect(deleted).toBe(true));
  });
});
