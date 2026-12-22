import { describe, expect, it } from 'vitest';
import { Lobby, type Client } from './lobby';
import { endRoundNow, type Game } from './game';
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

describe('gestes', () => {
  it('le geste arrive chez tous, sans toucher à la partie ; liste, délai et tour vérifiés par l’hôte', () => {
    let t = 0;
    const lobby = new Lobby({ now: () => t });
    const seen: string[][] = [[], []];
    const cs = [0, 1].map((i) => {
      const c = client();
      const send = c.send;
      c.send = (m: ServerMsg) => { if (m.type === 'gesture') seen[i].push(`${m.from}:${m.kind}`); send(m); };
      lobby.handle(c, { type: 'hello', secret: `s${i}`, name: `J${i}` });
      return c;
    });
    lobby.handle(cs[0], { type: 'create' });
    lobby.handle(cs[1], { type: 'join', code: cs[0].room!.code });
    lobby.handle(cs[1], { type: 'ready', ready: true });
    lobby.handle(cs[0], { type: 'addBot' });
    lobby.handle(cs[0], { type: 'addBot' });
    lobby.handle(cs[0], { type: 'start' });
    const [a, b] = cs.map((c) => c.room!.you);
    const g = (lobby as unknown as { rooms: Map<string, { game: Game }> }).rooms.get(cs[0].room!.code)!.game;
    const before = JSON.stringify(g);

    lobby.handle(cs[1], { type: 'gesture', kind: 'toc' });
    expect(seen).toEqual([[`${b}:toc`], [`${b}:toc`]]);
    lobby.handle(cs[1], { type: 'gesture', kind: 'bravo' }); // trop tôt
    t += 3000;
    lobby.handle(cs[1], { type: 'gesture', kind: 'insulte' as never });
    expect(seen[0]).toHaveLength(1);

    g.active = g.players.findIndex((p) => p.id === a);
    lobby.handle(cs[0], { type: 'gesture', kind: 'vite' }); // son propre tour
    expect(seen[0]).toHaveLength(1);
    lobby.handle(cs[1], { type: 'gesture', kind: 'vite' });
    expect(seen[0].at(-1)).toBe(`${b}:vite`);
    expect(JSON.stringify({ ...g, active: JSON.parse(before).active })).toBe(before);
    expect(cs.flatMap((c) => c.errors)).toEqual([]);

    t += 3000;
    endRoundNow(g, a, t);
    lobby.handle(cs[1], { type: 'gesture', kind: 'pfff' }); // manche finie
    expect(seen[0]).toHaveLength(2);
  });
});

describe('salle', () => {
  it('4 joueurs rejoignent, se mettent prêts, l’hôte lance ; mains privées', () => {
    const lobby = new Lobby();
    const cs = ['Ana', 'Bob', 'Cléo', 'Dan'].map((n) => {
      const c = client();
      lobby.handle(c, { type: 'hello', secret: n, name: n });
      return c;
    });
    lobby.handle(cs[0], { type: 'create' });
    const code = cs[0].room!.code;
    expect(code).toMatch(/^RMI-[A-Z2-9]{4}$/);
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'join', code: code.toLowerCase() });
    expect(cs[0].room!.players).toHaveLength(4);
    lobby.handle(cs[0], { type: 'start' });
    expect(cs[0].errors.at(-1)).toMatch(/prêts/);
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'ready', ready: true });
    lobby.handle(cs[0], { type: 'start' });
    const hands = cs.map((c) => c.room!.game!.hand);
    expect(hands.every((h) => h.length === 12)).toBe(true);
    expect(new Set(hands.flat()).size).toBe(48);
  });

  it('l’hôte ajoute des bots ; le mode solo lance avec 3 bots qui jouent', () => {
    let t = 0;
    const lobby = new Lobby({ now: () => t });
    const me = client();
    lobby.handle(me, { type: 'hello', secret: 's', name: 'Mickaël' });
    lobby.handle(me, { type: 'create' });
    lobby.handle(me, { type: 'addBot' });
    expect(me.room!.players.filter((p) => p.bot)).toHaveLength(1);
    lobby.handle(me, { type: 'solo' });
    const before = me.room!.game!.log.length;
    expect(me.room!.players.filter((p) => p.bot)).toHaveLength(3);
    for (let i = 0; i < 60 && me.room!.game!.activeId !== me.room!.you; i++) {
      t += 1000;
      lobby.tick();
    }
    expect(me.room!.game!.activeId).toBe(me.room!.you);
    expect(me.room!.game!.log.length).toBeGreaterThan(before);
  });

  it('l’état survit à un rechargement de l’hôte (snapshot / restore)', () => {
    const a = new Lobby();
    const me = client();
    a.handle(me, { type: 'hello', secret: 's', name: 'Mickaël' });
    a.handle(me, { type: 'solo' });
    const hand = me.room!.game!.hand;
    const b = new Lobby();
    b.restore(a.snapshot());
    const again = client();
    b.handle(again, { type: 'hello', secret: 's', name: 'Mickaël' });
    expect(again.room!.game!.hand).toEqual(hand);
  });

  it('hôte absent (ticks arrêtés) : le chrono du tour est mis en pause, pas expiré', () => {
    let t = 0;
    const lobby = new Lobby({ now: () => t });
    const cs = ['Ana', 'Bob', 'Cléo', 'Dan'].map((n) => {
      const c = client();
      lobby.handle(c, { type: 'hello', secret: n, name: n });
      return c;
    });
    lobby.handle(cs[0], { type: 'create' });
    lobby.handle(cs[0], { type: 'setRules', rules: { timer: true } });
    const code = cs[0].room!.code;
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'join', code });
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'ready', ready: true });
    lobby.handle(cs[0], { type: 'start' });
    lobby.tick();
    const g = cs[0].room!.game!;
    const active = g.activeId;
    const left = g.turnEndsAt! - t;
    t += 5 * 60 * 1000; // 5 minutes sans tick : l'hôte était dans une autre appli
    lobby.tick();
    const after = cs[0].room!.game!;
    expect(after.activeId).toBe(active);
    expect(after.turnEndsAt! - t).toBeGreaterThan(left - 2000);
  });
  it('fin de manche : un joueur déconnecté bloque, l’hôte lance sans lui', () => {
    const lobby = new Lobby();
    const cs = ['Ana', 'Bob', 'Cléo', 'Dan'].map((n) => {
      const c = client();
      lobby.handle(c, { type: 'hello', secret: n, name: n });
      return c;
    });
    lobby.handle(cs[0], { type: 'create' });
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'join', code: cs[0].room!.code });
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'ready', ready: true });
    lobby.handle(cs[0], { type: 'start' });
    const room = [...(lobby as unknown as { rooms: Map<string, { game: Game }> }).rooms.values()][0];
    endRoundNow(room.game, room.game.players[0].id, Date.now());
    lobby.disconnect(cs[3]);
    for (const c of cs.slice(0, 3)) lobby.handle(c, { type: 'nextReady', ready: true });
    expect(room.game.status).toBe('roundOver');
    lobby.handle(cs[1], { type: 'skipAbsent' });
    expect(cs[1].errors.at(-1)).toMatch(/hôte/);
    lobby.handle(cs[0], { type: 'skipAbsent' });
    expect(room.game.status).toBe('playing');
    expect(room.game.roundIdx).toBe(1);
  });
});

describe('passer le tour d’un joueur déconnecté', () => {
  function table() {
    const lobby = new Lobby();
    const cs = ['Ana', 'Bob', 'Cléo', 'Dan'].map((n) => {
      const c = client();
      lobby.handle(c, { type: 'hello', secret: n, name: n });
      return c;
    });
    lobby.handle(cs[0], { type: 'create' });
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'join', code: cs[0].room!.code });
    for (const c of cs.slice(1)) lobby.handle(c, { type: 'ready', ready: true });
    lobby.handle(cs[0], { type: 'start' });
    const g = [...(lobby as unknown as { rooms: Map<string, { game: Game }> }).rooms.values()][0].game;
    g.active = 1;
    g.phase = 'draw';
    return { lobby, cs, g, bob: g.players[1] };
  }

  it('l’hôte le passe : une carte piochée, une défaussée, au suivant ; un double toucher ne passe pas le suivant', () => {
    const { lobby, cs, g, bob } = table();
    lobby.disconnect(cs[1]);
    const before = bob.hand.length;
    lobby.handle(cs[0], { type: 'skipTurn', id: bob.id });
    lobby.handle(cs[0], { type: 'skipTurn', id: bob.id });
    expect(cs[0].errors).toEqual([]);
    expect(bob.hand).toHaveLength(before);
    expect(g.active).toBe(2);
    expect(g.phase).toBe('draw');
  });

  it('déjà pioché : il ne pioche pas une deuxième fois', () => {
    const { lobby, cs, g, bob } = table();
    lobby.handle(cs[1], { type: 'draw', source: 'deck' });
    const [hand, deck] = [bob.hand.length, g.deck.length];
    lobby.disconnect(cs[1]);
    lobby.handle(cs[0], { type: 'skipTurn', id: bob.id });
    expect(bob.hand).toHaveLength(hand - 1);
    expect(g.deck).toHaveLength(deck);
    expect(g.active).toBe(2);
  });

  it('refusé pour un joueur en ligne, et à un autre que l’hôte', () => {
    const { lobby, cs, g, bob } = table();
    lobby.handle(cs[0], { type: 'skipTurn', id: bob.id });
    expect(cs[0].errors.at(-1)).toMatch(/en ligne/);
    lobby.disconnect(cs[1]);
    lobby.handle(cs[2], { type: 'skipTurn', id: bob.id });
    expect(cs[2].errors.at(-1)).toMatch(/hôte/);
    expect(g.active).toBe(1);
  });
});

describe('échange de joker par le réseau', () => {
  it('le message « exchange » est appliqué, un message mal formé est refusé sans rien casser', () => {
    const lobby = new Lobby();
    const me = client();
    lobby.handle(me, { type: 'hello', secret: 's', name: 'Ana' });
    lobby.handle(me, { type: 'solo' });
    const g = (lobby as unknown as { rooms: Map<string, { game: Game | null }> }).rooms.get(me.room!.code)!.game!;
    const p = g.players.find((x) => x.id === me.room!.you)!;
    g.active = g.players.indexOf(p);
    g.phase = 'play';
    Object.assign(p, { laid: true, hand: ['10S.0', '2D.0'] });
    g.melds = [
      { id: 'x', owner: p.id, type: 'brelan', cards: ['10H.0', '10C.0', 'JK.1'] },
      { id: 'y', owner: p.id, type: 'brelan', cards: ['QS.0', 'QH.0', 'QC.0'] },
    ];
    lobby.handle(me, { type: 'exchange' } as never);
    expect(me.errors.at(-1)).toMatch(/introuvable/);
    expect(p.hand).toHaveLength(2);
    lobby.handle(me, { type: 'exchange', meldId: 'x', card: '10S.0', toMeldId: 'y' });
    expect(me.room!.game!.melds[1].cards).toContain('JK.1');
    expect(me.room!.game!.hand).toEqual(['2D.0']);
  });
});

describe('prénoms identiques', () => {
  it('le deuxième reçoit un numéro, gardé après un retour, retiré s’il change de prénom', () => {
    const lobby = new Lobby();
    const enter = (secret: string, name: string, code?: string) => {
      const c = client();
      lobby.handle(c, { type: 'hello', secret, name });
      lobby.handle(c, code ? { type: 'join', code } : { type: 'create' });
      return c;
    };
    const host = enter('a', 'Ana');
    const code = host.room!.code;
    const two = enter('b', 'ana', code);
    enter('c', 'Aná', code);
    const names = () => host.room!.players.map((p) => p.name);
    expect(names()).toEqual(['Ana', 'ana 2', 'Aná 3']);

    lobby.disconnect(two);
    const back = client();
    lobby.handle(back, { type: 'hello', secret: 'b', name: 'ana' });
    expect(names()).toEqual(['Ana', 'ana 2', 'Aná 3']);
    lobby.handle(back, { type: 'setName', name: 'Bob' });
    expect(names()).toEqual(['Ana', 'Bob', 'Aná 3']);
  });

  it('un prénom très long garde son numéro, et un bot compte aussi', () => {
    const lobby = new Lobby();
    const host = client();
    lobby.handle(host, { type: 'hello', secret: 'a', name: 'x'.repeat(24) });
    lobby.handle(host, { type: 'create' });
    const b = client();
    lobby.handle(b, { type: 'hello', secret: 'b', name: 'x'.repeat(24) });
    lobby.handle(b, { type: 'join', code: host.room!.code });
    expect(host.room!.players[1].name).toBe(`${'x'.repeat(21)} 2`);
    lobby.handle(host, { type: 'addBot' });
    const bot = host.room!.players[2].name;
    lobby.handle(b, { type: 'setName', name: bot });
    expect(host.room!.players[1].name).toBe(`${bot} 2`);
  });
});
