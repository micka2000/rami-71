import { describe, expect, it, vi } from 'vitest';
import { newGame, setNextReady } from './game';
import { botStep, botBuy, findObjective, chooseDiscard } from './bot';
import { ROUNDS } from './cards';

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

describe('bot', () => {
  it('trouve un objectif « 2 brelans, 1 suite » dans sa main', () => {
    const hand = ['8S.0', '8D.0', '8C.0', '9C.0', '10C.0', 'JC.0', 'QC.0', 'KH.0', 'KS.0', 'JK.1', '3D.0', '5S.0'];
    const obj = findObjective(hand, ROUNDS[1]);
    expect(obj).not.toBeNull();
    expect(obj!.length).toBe(3);
  });

  it('ne défausse pas de joker', () => {
    expect(chooseDiscard(['JK.1', 'KD.0', 'KH.0'])).not.toBe('JK.1');
  });

  it('4 bots jouent une partie complète de 7 manches sans erreur', () => {
    for (const seed of [1, 7, 42]) {
      const rng = seeded(seed);
      // Le remélange de la défausse utilise Math.random : on le fixe pour que la partie soit reproductible.
      const random = vi.spyOn(Math, 'random').mockImplementation(seeded(seed + 1000));
      const players = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id }));
      const g = newGame(players, { timer: false, now: 0, rng });
      let steps = 0;
      while (g.status !== 'finished' && steps < 20_000) {
        steps++;
        if (g.status === 'roundOver') {
          for (const p of players) if (g.status === 'roundOver') setNextReady(g, p.id, true, steps, rng);
          continue;
        }
        for (const p of players) botBuy(g, p.id, steps);
        botStep(g, g.players[g.active].id, steps);
      }
      random.mockRestore();
      expect(g.status).toBe('finished');
      expect(g.players.every((p) => p.scores.length === 7)).toBe(true);
    }
  });
});

describe('bot et échange de joker', () => {
  it('échange un joker quand sa carte ne peut pas être ajoutée', () => {
    const g = newGame(['a', 'b', 'c', 'd'].map((id) => ({ id, name: id })), { timer: false, now: 0, rng: seeded(1) });
    const p = g.players[g.active];
    Object.assign(p, { laid: true, hand: ['10S.0', '2D.0'] });
    g.phase = 'play';
    g.melds = [
      { id: 'x', owner: p.id, type: 'brelan', cards: ['10H.0', '10C.0', '10D.0', 'JK.1'] },
      { id: 'y', owner: p.id, type: 'brelan', cards: ['QS.0', 'QH.0', 'QC.0'] },
    ];
    botStep(g, p.id, 1);
    expect(g.melds[0].cards).toContain('10S.0');
    expect(g.melds[1].cards).toContain('JK.1');
    expect(p.hand).toEqual([]);
  });
});
