// Joueur automatique, pour tester le jeu seul. Stratégie simple mais complète :
// chercher l'objectif dans sa main, le poser, compléter les combinaisons, défausser la carte la moins utile.

import { type CardId, type RoundDef, ROUNDS, card, checkObjective, RANKS, SUITS } from './cards';
import { type Game, addError, buyError, draw, lay, addToMeld, exchangeJoker, exchangeTargets, discard, requestBuy } from './game';

const POS: Record<string, number> = Object.fromEntries(RANKS.map((r, i) => [r, i + 1]));

function combos<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [h, ...t] = arr;
  return combos(t, k - 1).map((c) => [h, ...c]).concat(combos(t, k));
}

/** Combinaisons candidates présentes dans une main (avec au plus un joker chacune). */
function candidates(hand: CardId[]): CardId[][] {
  const out: CardId[][] = [];
  const nat = hand.filter((id) => !card(id).joker);
  const jokers = hand.filter((id) => card(id).joker);
  // Brelans : une carte par couleur, 3 naturelles, ou 2 naturelles + 1 joker.
  for (const r of RANKS) {
    const bySuit = new Map<string, CardId>();
    for (const id of nat) if (card(id).rank === r && !bySuit.has(card(id).suit!)) bySuit.set(card(id).suit!, id);
    const ids = [...bySuit.values()];
    for (const c of combos(ids, 3)) out.push(c);
    if (jokers.length) for (const c of combos(ids, 2)) out.push([...c, jokers[0]]);
  }
  // Suites : fenêtres de 4 positions consécutives (as en bas ou en haut), au plus un trou comblé par un joker.
  for (const s of SUITS) {
    const at = new Map<number, CardId>();
    for (const id of nat) {
      const c = card(id);
      if (c.suit !== s) continue;
      at.set(POS[c.rank!], id);
      if (c.rank === 'A') at.set(14, id);
    }
    for (let start = 1; start <= 11; start++) {
      const win: (CardId | undefined)[] = [0, 1, 2, 3].map((k) => at.get(start + k));
      const holes = win.filter((x) => !x).length;
      if (holes === 0) out.push(win as CardId[]);
      else if (holes === 1 && jokers.length) out.push(win.map((x) => x ?? jokers[0]));
    }
  }
  return out.filter((g) => new Set(g).size === g.length);
}

/** Cherche des combinaisons disjointes qui remplissent l'objectif de la manche. */
export function findObjective(hand: CardId[], round: RoundDef): CardId[][] | null {
  const need = round.brelans + round.suites;
  const cands = candidates(hand);
  let tries = 0;
  const pick = (from: number, used: Set<CardId>, acc: CardId[][]): CardId[][] | null => {
    if (acc.length === need) return checkObjective(round, acc) ? null : acc;
    if (++tries > 4000) return null;
    for (let i = from; i < cands.length; i++) {
      const g = cands[i];
      if (g.some((id) => used.has(id))) continue;
      g.forEach((id) => used.add(id));
      const r = pick(i + 1, used, [...acc, g]);
      g.forEach((id) => used.delete(id));
      if (r) return r;
    }
    return null;
  };
  return pick(0, new Set(), []);
}

/**
 * Utilité d'une carte pour l'objectif de la manche : les valeurs identiques ne comptent que si
 * l'objectif contient des brelans, les voisines de même couleur que s'il contient des suites.
 * Un doublon exact (même valeur, même couleur) ne sert à rien.
 */
function usefulness(id: CardId, hand: CardId[], round: RoundDef): number {
  const c = card(id);
  if (c.joker) return 100;
  if (hand.some((o) => o !== id && o < id && card(o).rank === c.rank && card(o).suit === c.suit)) return -1;
  const suits = new Set<string>();
  const near = new Set<number>();
  for (const o of hand) {
    if (o === id) continue;
    const d = card(o);
    if (d.joker) continue;
    if (d.rank === c.rank && d.suit !== c.suit) suits.add(d.suit!);
    if (d.suit === c.suit && d.rank !== c.rank) {
      const gap = Math.abs(POS[d.rank!] - POS[c.rank!]);
      if (gap <= 3) near.add(POS[d.rank!]);
    }
  }
  let u = 0;
  if (round.brelans) u += suits.size * (round.brelans >= round.suites ? 3 : 2);
  if (round.suites) u += near.size * (round.suites >= round.brelans ? 3 : 2);
  return u;
}

export function chooseDiscard(hand: CardId[], round: RoundDef = ROUNDS[0]): CardId {
  const pool = hand.filter((id) => !card(id).joker);
  if (!pool.length) return hand[0];
  return pool.slice().sort((a, b) => usefulness(a, hand, round) - usefulness(b, hand, round) || card(b).value - card(a).value)[0];
}

/** Prendre la défausse (ou l'acheter) si elle rapproche de l'objectif. */
export function wantsCard(id: CardId, hand: CardId[], round: RoundDef): boolean {
  if (card(id).joker) return true;
  return usefulness(id, [...hand, id], round) >= 6;
}

/**
 * Joue une étape du tour du joueur actif s'il est un bot. Renvoie true si l'état a changé.
 * Une étape par appel (pioche, puis pose + défausse) pour que les humains suivent.
 */
export function botStep(g: Game, botId: string, now: number): boolean {
  if (g.status !== 'playing' || g.vote || g.players[g.active].id !== botId) return false;
  const p = g.players[g.active];
  if (g.phase === 'draw') {
    const top = g.discard[g.discard.length - 1];
    // Objectif posé : la défausse vaut la peine si elle complète une combinaison de la table.
    const useful = top && (p.laid ? g.melds.some((m) => addError(g, m, [top]) === null || exchangeTargets(g, m, top).length > 0) : wantsCard(top, p.hand, ROUNDS[g.roundIdx]));
    draw(g, botId, useful ? 'discard' : 'deck', now);
    return true;
  }
  if (!p.laid) {
    const obj = findObjective(p.hand, ROUNDS[g.roundIdx]);
    if (obj) lay(g, botId, obj, now);
  }
  if (g.status !== 'playing') return true;
  if (p.laid) {
    // Compléter les combinaisons de la table, carte par carte, tant que ça passe.
    let added = true;
    while (added && p.hand.length > 1 && g.status === 'playing') {
      added = false;
      for (const id of p.hand.slice()) {
        const m = g.melds.find((x) => addError(g, x, [id]) === null);
        if (m) {
          addToMeld(g, botId, m.id, [id], now);
          added = true;
          break;
        }
        // Sinon, la carte peut prendre la place d'un joker.
        const from = g.melds.find((x) => exchangeTargets(g, x, id).length > 0);
        if (from) {
          exchangeJoker(g, botId, from.id, id, exchangeTargets(g, from, id)[0].id, now);
          added = true;
          break;
        }
      }
    }
  }
  if (g.status !== 'playing') return true;
  discard(g, botId, chooseDiscard(p.hand, ROUNDS[g.roundIdx]), now);
  return true;
}

/** Achat par un bot qui n'est pas actif : la carte doit l'aider et il garde un achat de réserve en début de manche. */
export function botBuy(g: Game, botId: string, now: number): boolean {
  const p = g.players.find((x) => x.id === botId);
  if (!p || p.laid || buyError(g, botId) !== null || g.buyRequests.includes(botId)) return false;
  if (!g.buyable) return false;
  const round = ROUNDS[g.roundIdx];
  const need = round.brelans * 3 + round.suites * 4;
  // Sans achat, la manche 7 est impossible (16 cartes pour 15 en main) : on achète dès que ça aide.
  if (!wantsCard(g.buyable.card, p.hand, round) && p.hand.length + 1 >= need) return false;
  requestBuy(g, botId, now);
  return true;
}
