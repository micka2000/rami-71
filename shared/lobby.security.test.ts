// Audit de sécurité du 2026-12-21 : un invité est un pair non fiable.
import { describe, expect, it } from 'vitest';
import { Lobby, type Client } from './lobby';
import type { RoomView, ServerMsg } from './protocol';

function client() {
  const c = {
    room: null as RoomView | null,
    errors: [] as string[],
    nudges: 0,
    sends: 0,
    send(m: ServerMsg) {
      c.sends++;
      if (m.type === 'room') c.room = m.room;
      if (m.type === 'chat' && c.room) c.room = { ...c.room, chat: m.chat };
      if (m.type === 'error') c.errors.push(m.message);
      if (m.type === 'nudged') c.nudges++;
    },
  };
  return c as typeof c & Client;
}

function room(now: () => number) {
  const lobby = new Lobby({ now });
  const [host, guest] = ['Ana', 'Bob'].map((n) => {
    const c = client();
    lobby.handle(c, { type: 'hello', secret: n, name: n });
    return c;
  });
  lobby.handle(host, { type: 'create' });
  lobby.handle(guest, { type: 'join', code: host.room!.code });
  return { lobby, host, guest };
}

describe('messages d’un invité non fiable', () => {
  it('ignore les messages malformés sans planter', () => {
    const { lobby, guest, host } = room(() => 0);
    for (const bad of [null, undefined, 42, 'start', [], {}, { type: 7 }]) expect(() => lobby.handle(guest, bad)).not.toThrow();
    expect(host.room!.players).toHaveLength(2);
  });

  it('limite le débit : au-delà de 20 messages par seconde, le reste est ignoré', () => {
    let t = 0;
    const { lobby, guest, host } = room(() => t);
    const before = host.sends;
    for (let i = 0; i < 500; i++) lobby.handle(guest, { type: 'chat', text: `spam ${i}` });
    expect(host.room!.chat.length).toBeLessThanOrEqual(20);
    expect(host.sends - before).toBeLessThanOrEqual(20);
    t += 1000;
    lobby.handle(guest, { type: 'chat', text: 'après une seconde' });
    expect(host.room!.chat.at(-1)?.text).toBe('après une seconde');
  });

  it('une relance du même joueur au plus toutes les 30 s', () => {
    let t = 0;
    const { lobby, guest, host } = room(() => t);
    for (let i = 0; i < 5; i++) lobby.handle(guest, { type: 'nudge', target: host.room!.you });
    expect(host.nudges).toBe(1);
    t += 30_000;
    lobby.handle(guest, { type: 'nudge', target: host.room!.you });
    expect(host.nudges).toBe(2);
  });
});
