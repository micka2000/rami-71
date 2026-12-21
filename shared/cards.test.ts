import { describe, expect, it } from 'vitest';
import { arrangeSuite, checkObjective, fullDeck, handPoints, isBrelan, isSuite, ROUNDS, slotDefs } from './cards';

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
