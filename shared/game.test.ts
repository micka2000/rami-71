import { describe, expect, it } from 'vitest';
import { BUY_WINDOW_MS, addToMeld, discard, requestBuy, resolveBuy, draw, expireTurn, lay, newGame, setNextReady, viewFor, type Game } from './game';

const P = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cléo' }, { id: 'd', name: 'Dan' }];

function seeded(seed = 1) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

function setup(timer = false): Game {
  return newGame(P, { timer, now: 0, rng: seeded() });
}

describe('partie', () => {
  it('distribue 12 cartes en manche 1, 1 carte en défausse, ne montre que sa main', () => {
    const g = setup();
    expect(g.players.every((p) => p.hand.length === 12)).toBe(true);
    expect(g.discard).toHaveLength(1);
    expect(g.deck).toHaveLength(108 - 48 - 1);
    const v = viewFor(g, 'b');
    expect(v.hand).toEqual(g.players[1].hand);
    expect(JSON.stringify(v)).not.toContain(g.players[0].hand[0] + '"]');
  });

  it('enchaîne pioche, défausse, sens horaire', () => {
    const g = setup();
    const first = g.players[g.active];
    expect(() => discard(g, first.id, first.hand[0], 1)).toThrow(/Pioche/);
    draw(g, first.id, 'deck', 1);
    const card = first.hand.find((c) => !c.startsWith('JK'))!;
    discard(g, first.id, card, 2);
    expect(g.players[g.active].id).not.toBe(first.id);
    expect(g.discard[g.discard.length - 1]).toBe(card);
  });

  /** A défausse ; B joue ensuite ; C et D peuvent acheter. */
  function abcd() {
    const g = setup();
    const n = g.players.length;
    const [A, B, C, D] = [0, 1, 2, 3].map((k) => g.players[(g.active + k) % n]);
    draw(g, A.id, 'deck', 1);
    const x = A.hand.find((c) => !c.startsWith('JK'))!;
    discard(g, A.id, x, 2);
    return { g, A, B, C, D, x };
  }

  it('achat : chrono de 12 s, priorité à l’ordre du tour et non au plus rapide (C avant D)', () => {
    const { g, A, B, C, D, x } = abcd();
    expect(() => requestBuy(g, A.id, 3)).toThrow(/propre/);
    expect(() => requestBuy(g, B.id, 3)).toThrow(/ton tour/);
    requestBuy(g, D.id, 3); // D clique en premier
    expect(g.buyEndsAt).toBe(3 + BUY_WINDOW_MS);
    requestBuy(g, C.id, 5); // C se joint
    draw(g, B.id, 'deck', 6); // B n'en veut pas
    expect(resolveBuy(g, 7)).toBe(false); // chrono pas fini
    const [c0, d0] = [C.hand.length, D.hand.length];
    expect(resolveBuy(g, 3 + BUY_WINDOW_MS)).toBe(true);
    expect(C.hand).toContain(x);
    expect(C.hand.length).toBe(c0 + 2);
    expect(C.achats).toBe(2);
    expect(D.hand.length).toBe(d0);
    expect(D.achats).toBe(3);
    expect(g.buyRequests).toEqual([]);
  });

  it('achat : B est prioritaire, s’il prend la carte elle est absorbée et l’achat annulé', () => {
    const { g, B, C, D, x } = abcd();
    requestBuy(g, C.id, 3);
    requestBuy(g, D.id, 3);
    draw(g, B.id, 'discard', 4);
    expect(B.hand).toContain(x);
    expect(g.buyRequests).toEqual([]);
    expect(C.achats).toBe(3);
    expect(D.achats).toBe(3);
  });

  it('achat : le chrono fini attend la décision de B ; si B défausse avant, l’achat est attribué d’abord', () => {
    const { g, B, D, x } = abcd();
    requestBuy(g, D.id, 3);
    expect(resolveBuy(g, 3 + BUY_WINDOW_MS + 1000)).toBe(false); // B n'a pas encore pioché
    draw(g, B.id, 'deck', 4);
    discard(g, B.id, B.hand.find((c) => !c.startsWith('JK') && c !== x)!, 5); // avant la fin du chrono
    expect(D.hand).toContain(x);
    expect(D.achats).toBe(2);
  });

  it('achat : impossible une fois son objectif posé', () => {
    const { g, C, D } = abcd();
    C.laid = true;
    expect(() => requestBuy(g, C.id, 3)).toThrow(/objectif est posé/);
    expect(viewFor(g, C.id).buyable).toBeNull();
    requestBuy(g, D.id, 3);
    expect(g.buyRequests).toEqual([D.id]);
  });

  it('refuse un objectif où les deux suites ont un joker, accepte s’il en reste une sans joker', () => {
    const g = setup();
    const p = g.players[g.active];
    p.hand = ['3H.0', 'JK.2', '5H.0', '6H.0', '9S.0', '10S.0', 'JS.0', 'JK.1', '7H.0', 'KD.0', 'QS.0'];
    draw(g, p.id, 'deck', 1);
    expect(() => lay(g, p.id, [['3H.0', 'JK.2', '5H.0', '6H.0'], ['9S.0', '10S.0', 'JS.0', 'JK.1']], 2)).toThrow(/sans joker/);
    expect(p.laid).toBe(false);
    lay(g, p.id, [['3H.0', 'JK.2', '5H.0', '6H.0'], ['9S.0', '10S.0', 'JS.0', 'QS.0']], 2);
    expect(p.laid).toBe(true);
    expect(g.melds[0].cards).toEqual(['3H.0', 'JK.2', '5H.0', '6H.0']);
  });

  it('jokers : un seul par combinaison, à la pose comme en complétant', () => {
    const g = setup();
    const p = g.players[g.active];
    p.hand = ['3H.0', 'JK.2', 'JK.3', '6H.0', '7H.0', '5H.0', '9S.0', '10S.0', 'JS.0', 'QS.0', 'KD.0'];
    draw(g, p.id, 'deck', 1);
    expect(() => lay(g, p.id, [['3H.0', 'JK.2', 'JK.3', '6H.0', '7H.0'], ['9S.0', '10S.0', 'JS.0', 'QS.0']], 2)).toThrow(/Un seul joker/);
    lay(g, p.id, [['JK.2', '5H.0', '6H.0', '7H.0'], ['9S.0', '10S.0', 'JS.0', 'QS.0']], 2);
    const withJoker = g.melds.find((m) => m.cards.includes('JK.2'))!;
    expect(() => addToMeld(g, p.id, withJoker.id, ['JK.3'], 3)).toThrow(/en a déjà un/);
  });

  it('la combinaison vierge reste sans joker jusqu’à la fin de la manche, pour tous les joueurs', () => {
    const g = setup();
    const a = g.players[g.active];
    a.hand = ['3H.0', 'JK.2', '5H.0', '6H.0', '9S.0', '10S.0', 'JS.0', 'QS.0', 'KD.0', '2C.0', '4C.0'];
    draw(g, a.id, 'deck', 1);
    lay(g, a.id, [['3H.0', 'JK.2', '5H.0', '6H.0'], ['9S.0', '10S.0', 'JS.0', 'QS.0']], 2);
    const clean = g.melds.find((m) => m.cards.includes('9S.0'))!;
    a.hand.push('JK.3', 'KS.0');
    expect(() => addToMeld(g, a.id, clean.id, ['JK.3'], 3)).toThrow(/rester sans joker/);
    addToMeld(g, a.id, clean.id, ['KS.0'], 3);
    expect(clean.cards).toContain('KS.0');
  });

  it('objectif posé sans joker : un autre joueur posé peut compléter une des combinaisons avec un joker, pas les deux', () => {
    const g = setup();
    const a = g.players[g.active];
    a.hand = ['3H.0', '4H.0', '5H.0', '6H.0', '9S.0', '10S.0', 'JS.0', 'QS.0', 'KD.0', '2C.0', '4C.0'];
    draw(g, a.id, 'deck', 1);
    lay(g, a.id, [['3H.0', '4H.0', '5H.0', '6H.0'], ['9S.0', '10S.0', 'JS.0', 'QS.0']], 2);
    discard(g, a.id, 'KD.0', 3);
    const b = g.players[g.active];
    b.hand = ['3D.0', '4D.0', '5D.0', '6D.0', '9C.0', '10C.0', 'JC.0', 'QC.0', 'JK.0', 'JK.1', '2S.0'];
    draw(g, b.id, 'deck', 4);
    lay(g, b.id, [['3D.0', '4D.0', '5D.0', '6D.0'], ['9C.0', '10C.0', 'JC.0', 'QC.0']], 5);
    const [h, s] = g.melds.filter((m) => m.owner === a.id);
    addToMeld(g, b.id, h.id, ['JK.0'], 6);
    expect(h.cards).toContain('JK.0');
    expect(() => addToMeld(g, b.id, s.id, ['JK.1'], 7)).toThrow(/rester sans joker/);
  });
});

describe('fin de manche', () => {
  it('vider sa main termine la manche, compte les points, puis manche suivante quand tous sont prêts', () => {
    const g = setup();
    const p = g.players[g.active];
    p.hand = ['3H.0', '4H.0', '5H.0', '6H.0', '9S.0', '10S.0', 'JS.0', 'QS.0', '7H.0'];
    draw(g, p.id, 'deck', 1);
    lay(g, p.id, [['3H.0', '4H.0', '5H.0', '6H.0'], ['9S.0', '10S.0', 'JS.0', 'QS.0']], 2);
    expect(p.laid).toBe(true);
    addToMeld(g, p.id, g.melds[0].id, ['7H.0'], 3);
    expect(g.melds[0].cards).toEqual(['3H.0', '4H.0', '5H.0', '6H.0', '7H.0']);
    const last = p.hand[0];
    if (last.startsWith('JK')) return; // tirage improbable
    discard(g, p.id, last, 4);
    expect(g.status).toBe('roundOver');
    expect(p.scores).toEqual([0]);
    expect(g.players.filter((x) => x.id !== p.id).every((x) => x.scores[0] > 0)).toBe(true);
    for (const x of g.players) setNextReady(g, x.id, true, 5, seeded(2));
    expect(g.roundIdx).toBe(1);
    expect(g.players.every((x) => x.hand.length === 12 && x.achats === 3)).toBe(true);
  });

  it('45 s par tour : pioche et défausse automatiques', () => {
    const g = setup(true);
    const p = g.players[g.active];
    expect(expireTurn(g, 44_000)).toBe(false);
    expect(expireTurn(g, 45_000, seeded(3))).toBe(true);
    expect(p.hand).toHaveLength(12);
    expect(g.players[g.active].id).not.toBe(p.id);
  });
});
