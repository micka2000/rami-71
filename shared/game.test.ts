import { describe, expect, it } from 'vitest';
import { addToMeld, buy, discard, draw, expireTurn, lay, newGame, setNextReady, viewFor, type Game } from './game';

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

  it('achat : carte de la défausse + une du paquet, 3 par manche', () => {
    const g = setup();
    const p = g.players[g.active];
    draw(g, p.id, 'deck', 1);
    discard(g, p.id, p.hand.find((c) => !c.startsWith('JK'))!, 2);
    const next = g.players[g.active];
    const buyer = g.players.find((x) => x.id !== next.id && x.id !== p.id)!;
    expect(() => buy(g, p.id, 3)).toThrow(/propre/);
    expect(() => buy(g, next.id, 3)).toThrow(/ton tour/);
    const before = buyer.hand.length;
    buy(g, buyer.id, 3);
    expect(buyer.hand.length).toBe(before + 2);
    expect(buyer.achats).toBe(2);
    expect(() => buy(g, next.id, 4)).toThrow();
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
