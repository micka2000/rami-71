import { describe, expect, it } from 'vitest';
import { arrangeSuite, checkObjective, fullDeck, growSuite, handPoints, isBrelan, isSuite, jokerStands, laidOrder, manualHand, moveCard, ROUNDS, slotDefs, sortHand, suiteOrders } from './cards';

describe('cartes', () => {
  it('108 cartes uniques', () => {
    const d = fullDeck();
    expect(d).toHaveLength(108);
    expect(new Set(d).size).toBe(108);
  });
  it('points : as et figures 10, joker 50', () => {
    expect(handPoints(['AS.0', 'KH.1', '7D.0', 'JK.1'])).toBe(77);
  });
});

describe('suites', () => {
  it('4 cartes qui se suivent, même couleur', () => {
    expect(isSuite(['9C.0', '10C.0', 'JC.0', 'QC.0'])).toBe(true);
    expect(isSuite(['9C.0', '10C.0', 'JC.0'])).toBe(false);
    expect(isSuite(['9C.0', '10H.0', 'JC.0', 'QC.0'])).toBe(false);
  });
  it('as en bas ou en haut, pas de tour', () => {
    expect(isSuite(['AS.0', '2S.0', '3S.0', '4S.0'])).toBe(true);
    expect(isSuite(['JS.0', 'QS.0', 'KS.0', 'AS.0'])).toBe(true);
    expect(isSuite(['QS.0', 'KS.0', 'AS.0', '2S.0'])).toBe(false);
  });
  it('joker comble un trou et se place dans l’ordre', () => {
    expect(arrangeSuite(['5D.0', 'JK.1', '7D.0', '8D.0'])).toEqual(['5D.0', 'JK.1', '7D.0', '8D.0']);
    expect(arrangeSuite(['QS.0', 'KS.0', 'AS.0', 'JK.1'])).toEqual(['JK.1', 'QS.0', 'KS.0', 'AS.0']);
  });
  it('pas plus de jokers que de cartes naturelles', () => {
    expect(isSuite(['5D.0', 'JK.1', 'JK.2', '8D.0'])).toBe(false);
  });
});

describe('brelans', () => {
  it('3 ou 4 cartes de même valeur, couleurs différentes', () => {
    expect(isBrelan(['8S.0', '8D.0', '8C.0'])).toBe(true);
    expect(isBrelan(['8S.0', '8D.0', '8C.0', '8H.1'])).toBe(true);
    expect(isBrelan(['8S.0', '8S.1', '8C.0'])).toBe(false);
    expect(isBrelan(['7S.0', '7H.0', 'JK.2'])).toBe(true);
  });
});

describe('objectifs', () => {
  const r2 = ROUNDS[1];
  it('emplacements : un de chaque type sans joker', () => {
    expect(slotDefs(r2)).toEqual([
      { type: 'brelan', joker: true }, { type: 'brelan', joker: false }, { type: 'suite', joker: false },
    ]);
  });
  it('2 brelans, 1 suite', () => {
    const ok = [['8S.0', '8D.0', '8C.0'], ['KH.0', 'KS.0', 'JK.1'], ['9C.0', '10C.0', 'JC.0', 'QC.0']];
    expect(checkObjective(r2, ok)).toBeNull();
  });
  it('refuse un objectif où chaque brelan a un joker', () => {
    const bad = [['8S.0', '8D.0', 'JK.2'], ['KH.0', 'KS.0', 'JK.1'], ['9C.0', '10C.0', 'JC.0', 'QC.0']];
    expect(checkObjective(r2, bad)).toMatch(/sans joker/);
  });
  it('refuse le mauvais nombre de combinaisons', () => {
    expect(checkObjective(r2, [['8S.0', '8D.0', '8C.0']])).toMatch(/objectif/);
  });
});

describe('préparation d’une suite', () => {
  it('le joker prend la place de la carte qu’il remplace, quel que soit l’ordre de sélection', () => {
    expect(arrangeSuite(['JK.1', '9H.1', 'JH.1', 'QH.1'])).toEqual(['9H.1', 'JK.1', 'JH.1', 'QH.1']);
    expect(arrangeSuite(['QH.1', 'JK.1', '9H.1', '10H.1'])).toEqual(['9H.1', '10H.1', 'JK.1', 'QH.1']);
  });
});

describe('suite complète de l’as à l’as', () => {
  const mid = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'].map((r) => `${r}H.0`);
  it('14 cartes, un as à chaque bout, quel que soit l’ordre', () => {
    expect(arrangeSuite(['AH.1', ...mid.slice().reverse(), 'AH.0'])).toEqual(['AH.1', ...mid, 'AH.0']);
  });
  it('un joker peut y tenir la place d’un as ou d’une autre carte', () => {
    expect(arrangeSuite([...mid, 'AH.0', 'JK.1'])).toEqual(['AH.0', ...mid, 'JK.1']);
    expect(arrangeSuite(['AH.0', 'AH.1', 'JK.1', ...mid.slice(1)])).toEqual(['AH.0', 'JK.1', ...mid.slice(1), 'AH.1']);
  });
  it('deux as refusés dans une suite plus courte, 15 cartes et doublons refusés', () => {
    expect(isSuite(['AH.0', 'AH.1', ...mid.slice(1)])).toBe(false);
    expect(isSuite(['AH.0', '2H.0', '3H.0', '4H.0', 'AH.1'])).toBe(false);
    expect(isSuite(['AH.0', ...mid, 'AH.1', 'JK.1'])).toBe(false);
    expect(isSuite(['AH.0', ...mid, '5H.1'])).toBe(false);
  });
});

describe('main rangée par le joueur', () => {
  it('garde son ordre, oublie les cartes parties, met les nouvelles à droite', () => {
    expect(manualHand(['5C.0', '9H.0', 'JK.1', '2D.0'], ['JK.1', 'KS.0', '5C.0'])).toEqual(['JK.1', '5C.0', '9H.0', '2D.0']);
  });
  it('déplace une carte avant une autre, ou tout à droite', () => {
    const h = ['5C.0', '9H.0', 'JK.1', '2D.0'];
    expect(moveCard(h, '2D.0', '9H.0')).toEqual(['5C.0', '2D.0', '9H.0', 'JK.1']);
    expect(moveCard(h, '5C.0', null)).toEqual(['9H.0', 'JK.1', '2D.0', '5C.0']);
    expect(moveCard(h, '5C.0', '9H.0')).toEqual(h);
  });
});

describe('tri par couleur', () => {
  const suits = (ids: string[]) => sortHand(ids, 'suit').map((id) => (id.startsWith('JK') ? '*' : id.split('.')[0].slice(-1))).join('');
  it('alterne noir et rouge, même quand une couleur manque', () => {
    expect(suits(['2D.0', '3C.0', '4H.0', '5S.0', 'JK.0'])).toBe('SHCD*');
    expect(suits(['2D.0', '3C.0', '5S.0'])).toBe('SDC');
    expect(suits(['3C.0', '4H.0', '5S.0'])).toBe('SHC');
    expect(suits(['2D.0', '4H.0', '5S.0'])).toBe('HSD');
    expect(suits(['2D.0', '3C.0', '4H.0'])).toBe('HCD');
    expect(suits(['3C.0', '5S.0'])).toBe('SC');
  });
});

describe('place du joker dans une suite', () => {
  const c = (t: string) => t.split(' ').map((x) => (x === 'JK' ? 'JK.1' : `${x}H.0`));
  const show = (o: string[][]) => o.map((l) => l.map((id) => id.split('.')[0].replace('H', '')).join(' '));
  const grow = (a: string, b: string) => show(growSuite(c(a), c(b)));
  it('au milieu, remplacé : le joueur choisit le bout', () => {
    expect(grow('2 3 JK 5', '4')).toEqual(['JK 2 3 4 5', '2 3 4 5 JK']);
    expect(growSuite(c('2 3 JK 5'), c('4')).map(jokerStands)).toEqual(['A♥', '6♥']);
  });
  it('à un bout, il continue dans le même sens', () => {
    expect(grow('2 3 4 JK', '5')).toEqual(['2 3 4 5 JK']);
    expect(grow('JK 3 4 5', '2')).toEqual(['JK 2 3 4 5']);
  });
  it('il change de bout seulement quand le sien est arrivé à l’as', () => {
    expect(grow('10 J Q K JK', 'A')).toEqual(['JK 10 J Q K A']);
    expect(grow('JK 2 3 4', 'A')).toEqual(['A 2 3 4 JK']);
  });
  it('sa place non prise, il ne bouge pas', () => {
    expect(grow('5 6 7 JK', '4')).toEqual(['4 5 6 7 JK']);
    expect(grow('5 6 7 JK', '9')).toEqual(['5 6 7 JK 9']);
    expect(grow('JK 6 7 8', '9')).toEqual(['JK 6 7 8 9']);
    expect(grow('JK 6 7 8', '10')).toEqual([]);
    expect(grow('5 6 7 JK', '3')).toEqual([]);
  });
  it('jusqu’à la suite complète', () => {
    expect(grow('2 3 4 5 6 7 8 9 10 J Q K JK', 'A')).toHaveLength(1);
    expect(grow('A 2 3 4 5 6 7 8 9 10 J Q JK', 'K')).toEqual(['A 2 3 4 5 6 7 8 9 10 J Q K JK']);
  });
  it('à la pose et quand un joker arrive : les deux bouts, sauf si l’as en ferme un', () => {
    expect(show(suiteOrders(c('5 6 7 JK')))).toEqual(['JK 5 6 7', '5 6 7 JK']);
    expect(show(suiteOrders(c('A 2 3 JK')))).toEqual(['A 2 3 JK']);
    expect(show(suiteOrders(c('Q K A JK')))).toEqual(['JK Q K A']);
    expect(show(suiteOrders(c('J Q K JK')))).toEqual(['JK J Q K', 'J Q K JK']);
    expect(show(suiteOrders(c('5 7 8 JK')))).toEqual(['5 JK 7 8']);
    expect(grow('5 6 7 8', 'JK')).toHaveLength(2);
    expect(show([laidOrder(c('JK 5 6 7')), laidOrder(c('6 JK 5 7'))])).toEqual(['JK 5 6 7', '5 6 7 JK']);
  });
});
