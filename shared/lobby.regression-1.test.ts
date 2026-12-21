// Regression: ISSUE-001 — un joueur déconnecté avant le lancement bloque sa place, l'hôte ne peut pas le retirer
// Found by /qa on 2026-12-21
// Report: .gstack/qa-reports/run-20261221T201021Z/qa-report-rami-71-2026-12-21.md
import { describe, expect, it } from 'vitest';
import { Lobby, type Client } from './lobby';
import type { RoomView, ServerMsg } from './protocol';

function client() {
  const c = {
    room: null as RoomView | null,
    errors: [] as string[],
    send(m: ServerMsg) {
      if (m.type === 'room') c.room = m.room;
      if (m.type === 'error') c.errors.push(m.message);
    },
  };
  return c as typeof c & Client;
}

describe('salle : place d’un joueur déconnecté', () => {
  it('l’hôte retire un joueur déconnecté, un joueur en ligne (prévenu), jamais lui-même', () => {
    const lobby = new Lobby();
    const [host, bob, cleo] = ['Ana', 'Bob', 'Cléo'].map((n) => {
      const c = client();
      lobby.handle(c, { type: 'hello', secret: n, name: n });
      return c;
    });
    lobby.handle(host, { type: 'create' });
    const code = host.room!.code;
    lobby.handle(bob, { type: 'join', code });
    lobby.handle(cleo, { type: 'join', code });
    const bobId = bob.room!.you;
    const cleoId = cleo.room!.you;

    lobby.disconnect(bob);
    expect(host.room!.players.find((p) => p.id === bobId)?.connected).toBe(false);

    lobby.handle(host, { type: 'removeBot', id: bobId });
    expect(host.room!.players.map((p) => p.id)).not.toContain(bobId);

    lobby.handle(host, { type: 'removeBot', id: cleoId });
    expect(host.room!.players.map((p) => p.id)).not.toContain(cleoId);
    expect(cleo.room).toBeNull();
    expect(cleo.errors.at(-1)).toMatch(/retiré/);

    lobby.handle(host, { type: 'removeBot', id: host.room!.you });
    expect(host.room!.players.map((p) => p.id)).toContain(host.room!.you);

    lobby.handle(bob, { type: 'join', code });
    lobby.handle(host, { type: 'start' });
    lobby.handle(cleo, { type: 'join', code });
    expect(host.room!.players).toHaveLength(2);
  });
});
