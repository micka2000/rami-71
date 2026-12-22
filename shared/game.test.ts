import { describe, expect, it } from 'vitest';
import { endRoundNow, BUY_WINDOW_MS, VOTE_MS, addToMeld, castVote, expireVote, isBlocked, exchangeJoker, exchangeTargets, discard, requestBuy, resolveBuy, draw, expireTurn, lay, newGame, setNextReady, viewFor, type Game, type Meld } from './game';

const P = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Bob' }, { id: 'c', name: 'Cléo' }, { id: 'd', name: 'Dan' }];

function seeded(seed = 1) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

function setup(timer = false): Game {
  return newGame(P, { timer, now: 0, rng: seeded() });
}

describe('partie', () => {
  it('distribue 12 cartes en manche 1, ne montre que sa main', () => {
    const g = setup();
    expect(g.players.every((p) => p.hand.length === 12)).toBe(true);
    expect(g.deck).toHaveLength(108 - 48);
    const v = viewFor(g, 'b');
    expect(v.hand).toEqual(g.players[1].hand);
    expect(JSON.stringify(v)).not.toContain(g.players[0].hand[0] + '"]');
  });

  it('tournante : aucune carte retournée, à chaque manche', () => {
    const g = setup();
    for (let round = 0; round < 2; round++) {
      const first = g.players[g.active];
      const next = g.players[(g.active + 1) % 4];
      expect(g.discard).toEqual([]);
      for (const p of g.players) expect(viewFor(g, p.id)).toMatchObject({ discardTop: null, buyable: null });
      expect(() => draw(g, first.id, 'discard', 1)).toThrow(/défausse est vide/);
      expect(() => requestBuy(g, next.id, 1)).toThrow(/Aucune carte/);
      const top = g.deck[g.deck.length - 1];
      draw(g, first.id, 'deck', 1);
      expect(viewFor(g, first.id).hand).toContain(top);
      expect(JSON.stringify(viewFor(g, next.id))).not.toContain(`"${top}"`);
      const card = first.hand.find((c) => !c.startsWith('JK'))!;
      discard(g, first.id, card, 2);
      expect(viewFor(g, next.id).discardTop).toBe(card);
      if (round === 0) {
        endRoundNow(g, null, 3);
        for (const p of g.players) setNextReady(g, p.id, true, 4, seeded());
      }
    }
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

describe('échange de joker', () => {
  const B10 = ['10H.0', '10C.0', 'JK.1'], BQ = ['QS.0', 'QH.0', 'QC.0'], B7 = ['7S.0', '7H.0', '7C.0'];
  const MID = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].map((r) => `${r}H.0`);
  const S5 = ['5C.0', '6C.0', '7C.0', '8C.0'];

  /** Joueur actif posé, avec cette main ; combinaisons [siège après lui, cartes]. */
  function table(hand: string[], melds: [number, string[]][]) {
    const g = setup();
    const at = (k: number) => g.players[(g.active + k) % 4];
    const p = at(0);
    p.hand = hand.slice();
    p.laid = true;
    g.phase = 'play';
    g.melds = melds.map(([k, cards], i): Meld => ({ id: `m${i}`, owner: at(k).id, type: cards.length > 3 && cards[0].slice(0, -3) !== cards[1].slice(0, -3) ? 'suite' : 'brelan', cards: cards.slice() }));
    return { g, p };
  }
  /** Coup refusé avec ce message, et rien n'a bougé. */
  function refused(g: Game, pid: string, from: string, id: string, to: string, msg: RegExp) {
    const before = JSON.stringify(g);
    expect(() => exchangeJoker(g, pid, from, id, to, 1)).toThrow(msg);
    expect(JSON.stringify(g)).toBe(before);
  }

  it('l’exemple de Mamoun : 10♠ dans le brelan de 10 de Nadia, le joker dans son brelan de Dames', () => {
    const { g, p } = table(['10S.0', '2D.0'], [[1, B10], [1, BQ]]);
    exchangeJoker(g, p.id, 'm0', '10S.0', 'm1', 1);
    expect(g.melds[0].cards.slice().sort()).toEqual(['10C.0', '10H.0', '10S.0']);
    expect(g.melds[1].cards).toContain('JK.1');
    expect(p.hand).toEqual(['2D.0']);
    expect(g.log[0].text).toMatch(/a posé le 10♠ à la place d’un joker, déplacé dans/);
    // Le brelan de 10 est maintenant le seul vierge : il est protégé.
    p.hand.push('JK.2');
    expect(() => addToMeld(g, p.id, 'm0', ['JK.2'], 2)).toThrow(/rester sans joker/);
  });

  it('capture de Mamoun : le 2♦ prend la place du joker de Léo, qui ne va que dans un brelan qui peut le recevoir', () => {
    const { g, p } = table(['2C.0', '3C.1', '10C.1', '2D.0', '2D.1'], [
      [1, ['AS.0', 'AD.0', 'AC.0']], [1, ['3S.0', '3C.0', 'JK.1']],
      [2, ['4S.0', '4D.0', '4C.0', 'JK.2']], [2, ['6S.0', '6D.0', '6C.0']],
      [3, ['2S.0', '2C.1', 'JK.3']], [3, ['10S.0', '10H.0', '10C.0', '10D.0']],
      [0, ['9H.0', '9S.0', '9D.0']], [0, ['JH.0', 'JC.0', 'JD.0']], [0, ['8D.0', '9D.1', '10D.1', 'JD.1']],
    ]);
    // Seulement mes brelans de 9 et de valets : les as et les 6 sont les derniers vierges de Nadia et Karim, les 10 sont pleins.
    expect(exchangeTargets(g, g.melds[4], '2D.0').map((m) => m.id)).toEqual(['m6', 'm7']);
    exchangeJoker(g, p.id, 'm4', '2D.0', 'm6', 1);
    expect(p.hand).toEqual(['2C.0', '3C.1', '10C.1', '2D.1']);
    expect(g.melds[6].cards).toContain('JK.3');
    // Une fois mes 9 servis, il ne reste aucune place légitime : le joker des 3 ne bouge plus.
    p.hand.push('3D.0');
    g.melds[4].cards = ['2S.0', '2C.1', '2D.0', '2H.0'];
    expect(exchangeTargets(g, g.melds[1], '3D.0').map((m) => m.id)).toEqual(['m0']);
    g.melds[0].cards.push('AH.0');
    expect(exchangeTargets(g, g.melds[1], '3D.0')).toEqual([]);
  });

  it('plusieurs échanges dans le même tour', () => {
    const { g, p } = table(['10S.0', 'QD.0', '2D.0'], [[1, B10], [1, BQ]]);
    exchangeJoker(g, p.id, 'm0', '10S.0', 'm1', 1);
    exchangeJoker(g, p.id, 'm1', 'QD.0', 'm0', 2);
    expect(g.melds[0].cards).toContain('JK.1');
    expect(g.melds[1].cards).toHaveLength(4);
    expect(p.hand).toEqual(['2D.0']);
  });

  it('un brelan plein (3 cartes et un joker) accepte l’échange', () => {
    const { g, p } = table(['10S.0', '2D.0'], [[1, [...B10, '10D.0']], [1, BQ]]);
    expect(() => addToMeld(g, p.id, 'm0', ['10S.0'], 1)).toThrow();
    exchangeJoker(g, p.id, 'm0', '10S.0', 'm1', 1);
    expect(g.melds[0].cards).toHaveLength(4);
  });

  it('destination refusée : déjà un joker, pleine, autre type, même combinaison, dernière vierge d’un autre joueur', () => {
    const { g, p } = table(['10S.0', '2D.0'], [
      [1, B10], [1, ['QS.0', 'QH.0', 'JK.2']], [1, ['KS.0', 'KH.0', 'KC.0', 'KD.0']], [1, S5], [2, B7],
    ]);
    refused(g, p.id, 'm0', '10S.0', 'm1', /en a déjà un|ne complètent pas/);
    refused(g, p.id, 'm0', '10S.0', 'm2', /ne complètent pas/);
    refused(g, p.id, 'm0', '10S.0', 'm3', /autre brelan/);
    refused(g, p.id, 'm0', '10S.0', 'm0', /autre combinaison/);
    refused(g, p.id, 'm0', '10S.0', 'm4', /rester sans joker/);
    expect(exchangeTargets(g, g.melds[0], '10S.0')).toEqual([]);
  });

  it('chez un autre joueur, permis s’il garde un brelan vierge', () => {
    const { g, p } = table(['10S.0', '2D.0'], [[1, B10], [2, BQ], [2, B7]]);
    expect(exchangeTargets(g, g.melds[0], '10S.0').map((m) => m.id)).toEqual(['m1', 'm2']);
    exchangeJoker(g, p.id, 'm0', '10S.0', 'm2', 1);
    expect(g.melds[2].cards).toContain('JK.1');
  });

  it('carte refusée : mauvaise valeur, couleur déjà là, joker, absente de la main, combinaison sans joker', () => {
    const { g, p } = table(['9S.0', '10H.1', 'JK.3', 'QD.0'], [[1, B10], [1, BQ]]);
    refused(g, p.id, 'm0', '9S.0', 'm1', /remplacer le joker/);
    refused(g, p.id, 'm0', '10H.1', 'm1', /remplacer le joker/);
    refused(g, p.id, 'm0', 'JK.3', 'm1', /remplacer le joker/);
    refused(g, p.id, 'm0', '10S.0', 'm1', /pas dans ta main/);
    refused(g, p.id, 'm1', 'QD.0', 'm0', /pas de joker/);
    refused(g, p.id, 'm9', 'QD.0', 'm0', /introuvable/);
  });

  it('refusé avant d’avoir posé, avant de piocher et hors de son tour', () => {
    const { g, p } = table(['10S.0', '2D.0'], [[1, B10], [1, BQ]]);
    p.laid = false;
    refused(g, p.id, 'm0', '10S.0', 'm1', /Pose d’abord/);
    p.laid = true;
    g.phase = 'draw';
    refused(g, p.id, 'm0', '10S.0', 'm1', /Pioche/);
    g.phase = 'play';
    refused(g, g.players.find((x) => x !== p)!.id, 'm0', '10S.0', 'm1', /ton tour/);
  });

  it('suite : le joker sort seulement si elle est complète de l’as à l’as', () => {
    const short = table(['AH.0', '2D.0'], [[1, [...MID, 'JK.1']], [1, S5]]);
    refused(short.g, short.p.id, 'm0', 'AH.0', 'm1', /as à l’as/);
    const { g, p } = table(['AH.1', '2D.0'], [[1, ['AH.0', ...MID, 'JK.1']], [1, S5]]);
    exchangeJoker(g, p.id, 'm0', 'AH.1', 'm1', 1);
    expect(g.melds[0].cards).toHaveLength(14);
    expect(g.melds[0].cards).not.toContain('JK.1');
    expect(g.melds[1].cards).toContain('JK.1');
  });

  it('échanger avec sa dernière carte termine la manche', () => {
    const { g, p } = table(['10S.0'], [[1, B10], [1, BQ]]);
    exchangeJoker(g, p.id, 'm0', '10S.0', 'm1', 1);
    expect(g.status).toBe('roundOver');
    expect(g.roundWinner).toBe(p.id);
  });
});

describe('fin de manche sans gagnant', () => {
  /** Paquet vide, le joueur actif doit piocher. Deux vrais joueurs ou plus, le reste en bots. */
  function empty(humans: number, reshuffles: number) {
    const g = newGame(P.map((p, i) => ({ ...p, bot: i >= humans })), { timer: true, now: 0, rng: seeded() });
    g.discard = g.deck.splice(0);
    g.reshuffles = reshuffles;
    return { g, p: g.players[g.active] };
  }
  it('remélange une seule fois, puis fait voter ; la partie attend', () => {
    const { g, p } = empty(3, 0);
    draw(g, p.id, 'deck', 1);
    expect([g.reshuffles, g.vote, g.phase]).toEqual([1, null, 'play']);
    const e = empty(3, 1);
    draw(e.g, e.p.id, 'deck', 1);
    expect(e.g.vote).toEqual({ endsAt: 1 + VOTE_MS, votes: {} });
    expect(e.g.turnEndsAt).toBeNull();
    expect(() => draw(e.g, e.p.id, 'discard', 2)).toThrow(/vote/);
    expect(expireTurn(e.g, 1e9)).toBe(false);
  });
  it('majorité pour continuer : remélange, et on revote au paquet vide suivant', () => {
    const { g, p } = empty(3, 1);
    draw(g, p.id, 'deck', 1);
    castVote(g, 'a', false, 2);
    castVote(g, 'b', true, 2);
    expect(viewFor(g, 'a').vote).toMatchObject({ voted: ['a', 'b'], voters: 3, mine: false });
    expect(() => castVote(g, 'd', false, 2)).toThrow(/bot/);
    castVote(g, 'c', false, 3);
    expect([g.status, g.vote, g.phase]).toEqual(['playing', null, 'draw']);
    expect(g.deck.length).toBeGreaterThan(10);
    g.discard = g.deck.splice(0).concat(g.discard);
    draw(g, p.id, 'deck', 4);
    expect(g.vote).not.toBeNull();
  });
  it('égalité, aucun vote ou aucun vrai joueur : la manche s’arrête et chacun compte', () => {
    const a = empty(2, 1);
    draw(a.g, a.p.id, 'deck', 1);
    castVote(a.g, 'a', false, 2);
    castVote(a.g, 'b', true, 2);
    expect([a.g.status, a.g.endReason, a.g.roundWinner]).toEqual(['roundOver', 'vote', null]);
    expect(a.g.players.every((p) => p.scores.length === 1 && p.scores[0] > 0)).toBe(true);
    const b = empty(2, 1);
    draw(b.g, b.p.id, 'deck', 1);
    expect(expireVote(b.g, VOTE_MS)).toBe(false);
    expect(expireVote(b.g, 1 + VOTE_MS)).toBe(true);
    expect(b.g.status).toBe('roundOver');
    const c = empty(0, 1);
    draw(c.g, c.p.id, 'deck', 1);
    expect(c.g.status).toBe('roundOver');
  });
  it('sans réponse après 30 s, seuls les votes reçus comptent', () => {
    const { g, p } = empty(4, 1);
    draw(g, p.id, 'deck', 1);
    castVote(g, 'a', false, 2);
    expireVote(g, 1 + VOTE_MS);
    expect(g.status).toBe('playing');
  });
  it('blocage certain : manche 7 sans achat ni objectif, main trop courte pour poser', () => {
    const g = setup();
    g.roundIdx = 6;
    for (const p of g.players) Object.assign(p, { achats: 0, hand: p.hand.concat(g.deck.splice(0, 2)) });
    expect(isBlocked(g)).toBe(true);
    g.players[2].achats = 1;
    expect(isBlocked(g)).toBe(false);
  });
  it('blocage certain : tous posés, plus une carte ne va nulle part ; pas de blocage si une seule carte libre suffit', () => {
    const g = setup();
    g.roundIdx = 1;
    for (const p of g.players) Object.assign(p, { laid: true, hand: ['2C.0'] });
    g.melds = [{ id: 'x', owner: 'a', type: 'brelan', cards: ['9S.0', '9H.0', '9C.0', '9D.0'] }];
    g.deck = ['3C.0', '4D.0'];
    g.discard = ['5H.0'];
    expect(isBlocked(g)).toBe(true);
    g.melds[0].cards.pop();
    expect(isBlocked(g)).toBe(true);
    g.deck.push('9D.1');
    expect(isBlocked(g)).toBe(false);
    // Deux cartes chacun, une seule place : personne ne peut finir.
    for (const p of g.players) p.hand = ['2C.0', '2D.0'];
    expect(isBlocked(g)).toBe(true);
    g.melds.push({ id: 'y', owner: 'b', type: 'suite', cards: ['4D.1', '5D.1', '6D.1', 'JK.1'] });
    g.deck.push('8D.0');
    expect(isBlocked(g)).toBe(false);
  });
  it('la manche bloquée s’arrête à la défausse', () => {
    const g = setup();
    g.roundIdx = 1;
    for (const p of g.players) Object.assign(p, { laid: true, hand: ['2C.0', '2D.0'] });
    const p = g.players[g.active];
    p.hand.push('KD.0');
    g.phase = 'play';
    g.melds = [{ id: 'x', owner: 'a', type: 'brelan', cards: ['9S.0', '9H.0', '9C.0', '9D.0'] }];
    g.deck = ['3C.0'];
    discard(g, p.id, 'KD.0', 5);
    expect([g.status, g.endReason]).toEqual(['roundOver', 'blocked']);
  });
  it('ajouter une carte au milieu : le bout demandé est respecté', () => {
    const g = setup();
    const p = g.players[g.active];
    Object.assign(p, { laid: true, hand: ['4H.0', '2C.0'] });
    g.phase = 'play';
    g.melds = [{ id: 's', owner: p.id, type: 'suite', cards: ['2H.0', '3H.0', 'JK.1', '5H.0'] }];
    addToMeld(g, p.id, 's', ['4H.0'], 1, 'low');
    expect(g.melds[0].cards).toEqual(['JK.1', '2H.0', '3H.0', '4H.0', '5H.0']);
  });
});
