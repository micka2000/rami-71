import { describe, expect, it } from 'vitest';
import { Lobby } from './lobby';
import type { ServerMsg } from './protocol';

/** PeerJS refuse un envoi JSON à partir de 16 300 octets, et signale l'erreur comme une liaison perdue. */
const PEER_LIMIT = 16_300;

function table() {
  let t = 0;
  const lobby = new Lobby({ now: () => (t += 1000) });
  const got: ServerMsg[][] = [[], []];
  const cs = got.map((list, i) => {
    const c = { send: (m: ServerMsg) => { list.push(structuredClone(m)); } };
    lobby.handle(c, { type: 'hello', secret: `s${i}`, name: `Joueur ${i}` });
    return c;
  });
  const room = () => got[1].flatMap((m) => (m.type === 'room' && m.room ? [m.room] : [])).at(-1)!;
  lobby.handle(cs[0], { type: 'create' });
  const code = got[0].flatMap((m) => (m.type === 'room' && m.room ? [m.room.code] : [])).at(-1)!;
  lobby.handle(cs[1], { type: 'join', code });
  lobby.handle(cs[1], { type: 'ready', ready: true });
  lobby.handle(cs[0], { type: 'addBot' });
  lobby.handle(cs[0], { type: 'addBot' });
  lobby.handle(cs[0], { type: 'start' });
  return { lobby, cs, got, room };
}
const size = (m: unknown) => new TextEncoder().encode(JSON.stringify(m)).byteLength;

describe('discussion', () => {
  it('même remplie de longs messages, elle ne coupe pas la liaison des invités', () => {
    const { lobby, cs, got, room } = table();
    for (let i = 0; i < 40; i++) lobby.handle(cs[1], { type: 'chat', text: '€'.repeat(280) });
    lobby.handle(cs[0], { type: 'discard', card: 'x' });
    // Un coup, une reconnexion : l'état complet repart, avec de la marge pour une table chargée.
    lobby.handle(cs[1], { type: 'join', code: room().code });
    expect(Math.max(...got[1].map(size))).toBeLessThan(PEER_LIMIT - 6000);
    expect(room().chat.at(-1)!.text).toBe('€'.repeat(280));
  });

  it('un message arrive chez tous sans renvoyer la partie', () => {
    const { lobby, cs, got } = table();
    got[0].length = got[1].length = 0;
    lobby.handle(cs[1], { type: 'chat', text: ' Bien joué ' });
    for (const list of got) {
      expect(list.map((m) => m.type)).toEqual(['chat']);
      const [m] = list;
      expect(m.type === 'chat' && m.chat.at(-1)).toMatchObject({ name: 'Joueur 1', text: 'Bien joué' });
    }
  });
});
