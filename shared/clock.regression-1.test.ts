// Regression: ISSUE-002 — un invité dont l'horloge est décalée voit un décompte faux (vote affiché à 0 s)
// Found by /qa on 2026-12-22
// Report: .gstack/qa-reports/run-20261222T182249Z/qa-report-rami-71-2026-12-22.md
import { describe, expect, it } from 'vitest';
import { clockSync } from './clock';
import { Lobby, type Client } from './lobby';
import type { RoomView, ServerMsg } from './protocol';

function room(now: number): RoomView {
  let r: RoomView | null = null;
  const c: Client = { send: (m: ServerMsg) => { if (m.type === 'room') r = m.room; } };
  const lobby = new Lobby({ now: () => now });
  lobby.handle(c, { type: 'hello', secret: 's', name: 'Ana' });
  lobby.handle(c, { type: 'solo' });
  const g = r!.game!;
  return { ...r!, game: { ...g, turnEndsAt: now + 45000, buyEndsAt: now + 12000, vote: { endsAt: now + 30000, voted: [], voters: 1, mine: null } } };
}

describe('heure de l’hôte chez un invité', () => {
  it.each([60000, -60000])('horloge décalée de %i ms : il reste le même temps que chez l’hôte', (skew) => {
    const sync = clockSync();
    const mine = 1e6 + skew + 80; // 80 ms de réseau
    const g = sync(room(1e6), mine).game!;
    expect(g.vote!.endsAt - mine).toBeCloseTo(30000, -3);
    expect(g.turnEndsAt! - mine).toBeCloseTo(45000, -3);
    expect(g.buyEndsAt! - mine).toBeCloseTo(12000, -3);
    expect(mine - g.log[0].at).toBeLessThan(1000);
  });
  it('horloges d’accord : rien ne bouge ; un message en retard ne change pas le décalage', () => {
    const sync = clockSync();
    const r = room(1e6);
    expect(sync(r, 1e6 + 90)).toBe(r);
    expect(sync(room(2e6), 2e6 + 9000).game!.vote!.endsAt).toBe(2e6 + 30000);
  });
});
