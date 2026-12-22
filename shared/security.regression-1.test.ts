import { describe, expect, it } from 'vitest';
import { Lobby, type Client } from './lobby';
import type { RoomView, ServerMsg } from './protocol';
import type { Game } from './game';

// Un invité peut modifier son navigateur : l'hôte ne doit faire confiance à aucun de ses messages.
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
type Inside = { rooms: Map<string, { game: Game | null; hostId: string; members: { id: string }[] }>; sessions: Map<string, unknown>; nudgedAt: Map<string, number> };

function hosted() {
  const host = client();
  const lobby = new Lobby({ codeGen: () => 'RMI-TEST', owner: host });
  lobby.handle(host, { type: 'hello', secret: 'hote', name: 'Ana' });
  lobby.handle(host, { type: 'create' });
  const guest = client();
  lobby.handle(guest, { type: 'hello', secret: 'invite', name: 'Bob' });
  return { lobby, host, guest, inside: lobby as unknown as Inside };
}

describe('invité malveillant', () => {
  it.each(['create', 'solo'] as const)('« %s » n’écrase pas la salle de l’hôte', (type) => {
    const { lobby, host, guest, inside } = hosted();
    lobby.handle(guest, { type });
    const room = inside.rooms.get('RMI-TEST')!;
    expect(room.hostId).toBe(host.room!.you);
    expect(room.members).toHaveLength(1);
    expect(guest.room).toBeNull();
  });

  it('une connexion n’occupe qu’une place, même en changeant d’identité', () => {
    const { lobby, guest, inside } = hosted();
    lobby.handle(guest, { type: 'join', code: 'RMI-TEST' });
    for (const s of ['x', 'y']) {
      lobby.handle(guest, { type: 'hello', secret: s, name: s });
      lobby.handle(guest, { type: 'join', code: 'RMI-TEST' });
    }
    expect(inside.rooms.get('RMI-TEST')!.members).toHaveLength(2);
    expect(inside.sessions.size).toBe(2);
  });

  it('relancer des joueurs inventés ne remplit pas la mémoire', () => {
    const { lobby, guest, inside } = hosted();
    lobby.handle(guest, { type: 'join', code: 'RMI-TEST' });
    for (let i = 0; i < 5; i++) lobby.handle(guest, { type: 'nudge', target: `faux${i}` });
    expect(inside.nudgedAt.size).toBe(0);
  });

  it('défausser une carte qu’on n’a pas ne déclenche pas l’achat en attente', () => {
    const me = client();
    const lobby = new Lobby();
    lobby.handle(me, { type: 'hello', secret: 's', name: 'Ana' });
    lobby.handle(me, { type: 'solo' });
    const g = (lobby as unknown as Inside).rooms.get(me.room!.code)!.game!;
    const i = g.players.findIndex((p) => p.id === me.room!.you);
    const other = g.players[(i + 1) % 4];
    const top = g.deck.pop()!;
    g.discard = [top];
    Object.assign(g, { active: i, phase: 'play', buyable: { card: top, from: 'personne' }, buyRequests: [other.id], buyEndsAt: Date.now() + 9000 });
    const before = other.hand.length;
    const absent = ['2S.0', '3S.0', '4S.0', '5S.0', '6S.0', '7S.0', '8S.0', '9S.0', '2D.0', '3D.0', '4D.0', '5D.0', '6D.0', '7D.0', '8D.0'].find((c) => !g.players[i].hand.includes(c))!;
    lobby.handle(me, { type: 'discard', card: absent });
    expect(me.errors.at(-1)).toMatch(/pas dans ta main/);
    expect(other.hand).toHaveLength(before);
    expect(g.buyRequests).toEqual([other.id]);
  });
});
