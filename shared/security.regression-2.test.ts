import { afterEach, describe, expect, it, vi } from 'vitest';
import { Lobby, type Client } from './lobby';
import type { RoomView, ServerMsg } from './protocol';

// Revue de sécurité du 22 décembre 2026 : valeurs piégées et connexions répétées d'un invité trafiqué.
function client() {
  const c = { room: null as RoomView | null, errors: [] as string[], send(m: ServerMsg) {
    if (m.type === 'room') c.room = m.room;
    if (m.type === 'error') c.errors.push(m.message);
  } };
  return c as typeof c & Client;
}
function hosted() {
  const host = client();
  const lobby = new Lobby({ codeGen: () => 'RMI-TEST', owner: host });
  lobby.handle(host, { type: 'hello', secret: 'hote', name: 'Ana' });
  lobby.handle(host, { type: 'create' });
  return { lobby, host, sessions: (lobby as unknown as { sessions: Map<string, unknown> }).sessions };
}
afterEach(() => vi.restoreAllMocks());

describe('invité malveillant, suite', () => {
  it('un objet à la place d’un texte ne provoque aucune erreur chez l’hôte', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { lobby, host } = hosted();
    const bad = { toString: 5, valueOf: 5 };
    const guest = client();
    expect(() => lobby.handle(guest, { type: 'hello', secret: bad, name: bad })).not.toThrow();
    lobby.handle(guest, { type: 'hello', secret: 'b', name: bad });
    lobby.handle(guest, { type: 'join', code: bad });
    lobby.handle(guest, { type: 'join', code: 'RMI-TEST' });
    lobby.handle(host, { type: 'addBot' });
    lobby.handle(host, { type: 'addBot' });
    lobby.handle(guest, { type: 'ready', ready: true });
    lobby.handle(host, { type: 'start' });
    for (const type of ['chat', 'setName', 'report', 'discard', 'exchange', 'add', 'lay', 'nudge', 'gesture'])
      lobby.handle(guest, { type, text: bad, name: bad, card: bad, meldId: bad, toMeldId: bad, cards: [bad], groups: [[bad]], target: bad, kind: bad });
    expect(log).not.toHaveBeenCalled();
    expect(host.room!.game!.status).toBe('playing');
  });

  it('se connecter en boucle ne remplit pas la mémoire, et une place en partie est gardée', () => {
    const { lobby, host, sessions } = hosted();
    for (let i = 0; i < 50; i++) {
      const c = client();
      lobby.handle(c, { type: 'hello', secret: `s${i}`, name: 'x' });
      lobby.disconnect(c);
    }
    expect(sessions.size).toBe(1);

    const bob = client();
    lobby.handle(bob, { type: 'hello', secret: 'bob', name: 'Bob' });
    lobby.handle(bob, { type: 'join', code: 'RMI-TEST' });
    lobby.handle(host, { type: 'addBot' });
    lobby.handle(host, { type: 'addBot' });
    lobby.handle(bob, { type: 'ready', ready: true });
    lobby.handle(host, { type: 'start' });
    const seat = bob.room!.you;
    lobby.handle(bob, { type: 'leave' }); // il quitte, ferme la page, puis revient
    lobby.disconnect(bob);
    const back = client();
    lobby.handle(back, { type: 'hello', secret: 'bob', name: 'Bob' });
    lobby.handle(back, { type: 'join', code: 'RMI-TEST' });
    expect(back.room!.you).toBe(seat);
  });
});
