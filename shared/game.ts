// Moteur de partie : état complet, actions, vue filtrée par joueur.
// Pur et synchrone : le serveur l'appelle, les tests aussi.

import { de } from './french';
import {
  type CardId, type MeldType, ROUNDS, card, fullDeck, handPoints, arrangeMeld, checkObjective, hasJoker, jokerCount,
  isBrelan, arrangeSuite, growSuite, laidOrder, pickOrder, RANKS, type Side,
} from './cards';

export const BUYS_PER_ROUND = 3;
export const TURN_SECONDS = 45;
/** La défausse refait le paquet une fois ; quand il se vide de nouveau, les joueurs votent. */
export const FREE_RESHUFFLES = 1;
export const VOTE_MS = 30000;
const LOG_MAX = 40;

export interface GamePlayer {
  id: string;
  name: string;
  hand: CardId[];
  laid: boolean;
  achats: number;
  /** Points par manche jouée. */
  scores: number[];
  /** Un bot ne vote pas. */
  bot?: boolean;
}

/** Vote quand le paquet est vide : arrêter la manche (true) ou continuer (false). */
export interface Vote { endsAt: number; votes: Record<string, boolean> }
export type EndReason = 'blocked' | 'vote' | 'empty';

export interface Meld {
  id: string;
  owner: string;
  type: MeldType;
  cards: CardId[];
}

export interface LogLine {
  at: number;
  text: string;
  /** Joueur qui a fait le coup, pour l'afficher à côté de son siège. */
  who?: string;
}

export interface Game {
  players: GamePlayer[]; // ordre des sièges, sens horaire
  roundIdx: number;
  dealer: number;
  active: number;
  phase: 'draw' | 'play';
  status: 'playing' | 'roundOver' | 'finished';
  deck: CardId[];
  discard: CardId[];
  melds: Meld[];
  /** Dernière carte défaussée, achetable par les autres joueurs tant qu'elle est en haut. */
  buyable: { card: CardId; from: string } | null;
  /** Joueurs qui ont demandé à acheter la carte, dans l'ordre des clics (la priorité suit l'ordre du tour). */
  buyRequests: string[];
  /** Fin du chrono d'achat, lancé par la première demande. */
  buyEndsAt: number | null;
  timer: boolean;
  turnEndsAt: number | null;
  roundWinner: string | null;
  /** Mains révélées en fin de manche. */
  revealed: Record<string, CardId[]> | null;
  nextReady: string[];
  log: LogLine[];
  meldSeq: number;
  /** Absents des parties sauvegardées avant la v0.13. */
  reshuffles?: number;
  vote?: Vote | null;
  endReason?: EndReason | null;
}

export type Rng = () => number;

function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n > 1 ? 's' : ''}`;
}

export class GameError extends Error {}

function fail(msg: string): never {
  throw new GameError(msg);
}

export function newGame(players: { id: string; name: string; bot?: boolean }[], opts: { timer: boolean; now: number; rng?: Rng }): Game {
  const g: Game = {
    players: players.map((p) => ({ id: p.id, name: p.name, hand: [], laid: false, achats: BUYS_PER_ROUND, scores: [], bot: !!p.bot })),
    roundIdx: -1,
    dealer: players.length - 1,
    active: 0,
    phase: 'draw',
    status: 'playing',
    deck: [],
    discard: [],
    melds: [],
    buyable: null,
    buyRequests: [],
    buyEndsAt: null,
    timer: opts.timer,
    turnEndsAt: null,
    roundWinner: null,
    revealed: null,
    nextReady: [],
    log: [],
    meldSeq: 0,
  };
  startRound(g, 0, opts.now, opts.rng ?? Math.random);
  return g;
}

function log(g: Game, now: number, text: string, who?: string) {
  g.log.unshift(who ? { at: now, text, who } : { at: now, text });
  if (g.log.length > LOG_MAX) g.log.length = LOG_MAX;
}

function startRound(g: Game, idx: number, now: number, rng: Rng) {
  const def = ROUNDS[idx];
  g.roundIdx = idx;
  g.dealer = (g.dealer + 1) % g.players.length;
  g.deck = shuffle(fullDeck(), rng);
  g.melds = [];
  g.buyable = null;
  clearBuy(g);
  g.roundWinner = null;
  g.revealed = null;
  g.nextReady = [];
  g.reshuffles = 0;
  g.vote = null;
  g.endReason = null;
  g.status = 'playing';
  for (const p of g.players) {
    p.hand = [];
    p.laid = false;
    p.achats = BUYS_PER_ROUND;
  }
  for (let i = 0; i < def.cards; i++) {
    for (let k = 1; k <= g.players.length; k++) g.players[(g.dealer + k) % g.players.length].hand.push(g.deck.pop()!);
  }
  // Tournante : aucune carte retournée. La première carte visible est la défausse du premier joueur.
  g.discard = [];
  g.active = (g.dealer + 1) % g.players.length;
  g.phase = 'draw';
  g.turnEndsAt = g.timer ? now + TURN_SECONDS * 1000 : null;
  log(g, now, `Manche ${idx + 1} lancée, objectif : ${def.goal}`);
}

function seat(g: Game, pid: string): GamePlayer {
  return g.players.find((p) => p.id === pid) ?? fail('Joueur inconnu dans cette partie.');
}

function requireTurn(g: Game, pid: string, phase: 'draw' | 'play') {
  if (g.status !== 'playing') fail('La manche est terminée.');
  if (g.vote) fail('La table vote d’abord : arrêter la manche ou continuer ?');
  if (g.players[g.active].id !== pid) fail('Ce n’est pas ton tour.');
  if (g.phase !== phase) fail(phase === 'draw' ? 'Tu as déjà pioché.' : 'Pioche d’abord une carte.');
}

/** Refait le paquet avec la défausse, sauf sa carte du haut. */
function reshuffle(g: Game, rng: Rng) {
  const top = g.discard.pop()!;
  g.deck = shuffle(g.discard, rng);
  g.discard = [top];
  g.reshuffles = (g.reshuffles ?? 0) + 1;
}

/** Pioche une carte du paquet, en remélangeant la défausse s'il est vide et que c'est encore permis. */
function takeFromDeck(g: Game, now: number, rng: Rng): CardId | null {
  if (!g.deck.length && g.discard.length > 1 && (g.reshuffles ?? 0) < FREE_RESHUFFLES) {
    reshuffle(g, rng);
    log(g, now, `Paquet vide : la défausse est remélangée`);
  }
  return g.deck.pop() ?? null;
}

/** Une manche s'arrête sans gagnant : tout le monde compte ses points. */
function stopRound(g: Game, reason: EndReason, now: number) {
  g.vote = null;
  g.endReason = reason;
  endRound(g, null, now);
}

/** Paquet vide et remélanges épuisés : les vrais joueurs votent. Sans eux, la manche s'arrête. */
function openVote(g: Game, now: number) {
  if (g.players.every((p) => p.bot)) return stopRound(g, 'vote', now);
  g.vote = { endsAt: now + VOTE_MS, votes: {} };
  g.turnEndsAt = null;
  log(g, now, 'Paquet vide : la table vote pour arrêter ou continuer');
}

export function castVote(g: Game, pid: string, stop: boolean, now: number, rng: Rng = Math.random) {
  if (g.status !== 'playing' || !g.vote) fail('Aucun vote en cours.');
  if (seat(g, pid).bot) fail('Un bot ne vote pas.');
  g.vote.votes[pid] = stop;
  if (g.players.every((p) => p.bot || p.id in g.vote!.votes)) closeVote(g, now, rng);
}

/** Temps écoulé : ceux qui n'ont pas répondu ne comptent pas. */
export function expireVote(g: Game, now: number, rng: Rng = Math.random): boolean {
  if (g.status !== 'playing' || !g.vote || now < g.vote.endsAt) return false;
  closeVote(g, now, rng);
  return true;
}

/** La majorité l'emporte ; une égalité, ou aucun vote, arrête la manche. */
function closeVote(g: Game, now: number, rng: Rng) {
  const votes = Object.values(g.vote!.votes);
  const stop = votes.filter(Boolean).length;
  const go = votes.length - stop;
  if (go <= stop) return stopRound(g, 'vote', now);
  g.vote = null;
  reshuffle(g, rng);
  g.turnEndsAt = g.timer ? now + TURN_SECONDS * 1000 : null;
  log(g, now, `Vote : on continue (${go} contre ${stop}), la défausse est remélangée`);
}

/**
 * Vrai seulement s'il est certain que plus personne ne peut vider sa main. Tout est compté au plus large
 * (chaque carte libre peut arriver chez n'importe qui) : dans le doute, la manche continue.
 * À appeler entre deux tours, quand le joueur actif n'a pas encore pioché.
 */
export function isBlocked(g: Game): boolean {
  const def = ROUNDS[g.roundIdx];
  const need = def.brelans * 3 + def.suites * 4;
  // Sans objectif posé, on peut encore poser si la main peut devenir assez grande : une pioche, et deux cartes par achat.
  if (g.players.some((p) => !p.laid && p.hand.length + 1 + 2 * p.achats >= need)) return false;
  const laid = g.players.filter((p) => p.laid);
  if (!laid.length) return true;
  const free = g.deck.concat(g.discard, ...g.players.map((p) => p.hand)).map(card);
  const has = (rank: string, suit: string) => free.some((c) => c.rank === rank && c.suit === suit);
  // Un joker peut encore être ajouté si un joueur a deux combinaisons vierges du même type.
  const spare = (type: MeldType) => g.players.some((p) => g.melds.filter((m) => m.owner === p.id && m.type === type && !hasJoker(m.cards)).length > 1);
  const jokers = spare('suite') || spare('brelan') ? free.filter((c) => c.joker).length : 0;
  const wildSuite = jokers > 0 || g.melds.some((m) => m.type === 'suite' && hasJoker(m.cards));
  let room = jokers;
  for (const m of g.melds) {
    const nat = m.cards.map(card).filter((c) => !c.joker);
    if (m.type === 'brelan') {
      room += ['S', 'H', 'C', 'D'].filter((s) => !nat.some((c) => c.suit === s) && has(nat[0].rank!, s)).length;
      continue;
    }
    const suit = nat[0].suit!;
    const own = nat.filter((c) => c.rank !== 'A').map((c) => RANKS.indexOf(c.rank!) + 1);
    const aces = nat.length - own.length;
    const rankAt = (p: number) => RANKS[(p - 1) % 13];
    // Chaque bout avance tant qu'une carte libre existe ; un joker peut combler un trou.
    for (const [from, step] of [[Math.max(...own), 1], [Math.min(...own), -1]] as const) {
      let gap = wildSuite ? 1 : 0;
      for (let p = from + step; p >= 1 && p <= 14; p += step) {
        if (has(rankAt(p), suit)) room++;
        else if (rankAt(p) === 'A' && aces) break;
        else if (gap-- <= 0) break;
      }
    }
    // Les trous tenus par le joker, entre deux cartes.
    for (let p = Math.min(...own) + 1; p < Math.max(...own); p++) if (!own.includes(p) && has(rankAt(p), suit)) room++;
  }
  // Une pioche et une défausse s'annulent : il faut compléter autant de fois qu'il reste de cartes en main.
  return laid.every((p) => p.hand.length > room);
}

function removeFromHand(p: GamePlayer, ids: CardId[]) {
  if (new Set(ids).size !== ids.length) fail('Une carte est en double dans ta sélection.');
  for (const id of ids) if (!p.hand.includes(id)) fail('Cette carte n’est pas dans ta main.');
  p.hand = p.hand.filter((id) => !ids.includes(id));
}

export function draw(g: Game, pid: string, source: 'deck' | 'discard', now: number, rng: Rng = Math.random) {
  requireTurn(g, pid, 'draw');
  const p = seat(g, pid);
  if (source === 'discard') {
    const top = g.discard.pop() ?? fail('La défausse est vide.');
    p.hand.push(top);
    if (g.buyable?.card === top) g.buyable = null;
    const wanted = g.buyRequests.length > 0;
    clearBuy(g);
    log(g, now, `${p.name} a pris le ${card(top).short} dans la défausse` + (wanted ? ' : prioritaire, l’achat est annulé' : ''), p.id);
  } else {
    if (!g.deck.length && g.discard.length > 1 && (g.reshuffles ?? 0) >= FREE_RESHUFFLES) return openVote(g, now);
    const c = takeFromDeck(g, now, rng);
    if (!c) {
      log(g, now, 'Plus aucune carte à piocher');
      return stopRound(g, 'empty', now);
    }
    p.hand.push(c);
    log(g, now, g.buyable ? `${p.name} pioche dans le paquet, le ${card(g.buyable.card).short} reste à acheter` : `${p.name} a pioché une carte`, p.id);
  }
  g.phase = 'play';
}

/** Durée du chrono d'achat : les autres joueurs peuvent se joindre à la demande. */
export const BUY_WINDOW_MS = 12000;

function clearBuy(g: Game) {
  g.buyRequests = [];
  g.buyEndsAt = null;
}

/** Pourquoi ce joueur ne peut pas demander à acheter la carte défaussée, ou null. */
export function buyError(g: Game, pid: string): string | null {
  if (g.status !== 'playing') return 'La manche est terminée.';
  if (g.vote) return 'La table vote d’abord.';
  const p = g.players.find((x) => x.id === pid);
  if (!p) return 'Tu ne joues pas à cette table.';
  if (g.players[g.active].id === pid) return 'C’est ton tour : prends la défausse au lieu de l’acheter.';
  if (!g.buyable || g.discard[g.discard.length - 1] !== g.buyable.card) return 'Aucune carte à acheter.';
  if (g.buyable.from === pid) return 'Tu ne peux pas racheter ta propre défausse.';
  if (p.laid) return 'Ton objectif est posé : tu ne peux plus acheter.';
  if (p.achats < 1) return 'Tu n’as plus d’achat pour cette manche.';
  return null;
}

/** Demande d'achat : la première lance le chrono, les autres s'y joignent. */
export function requestBuy(g: Game, pid: string, now: number) {
  const err = buyError(g, pid);
  if (err) fail(err);
  if (g.buyRequests.includes(pid)) return;
  g.buyRequests.push(pid);
  if (g.buyEndsAt === null) g.buyEndsAt = now + BUY_WINDOW_MS;
  log(g, now, `${seat(g, pid).name} veut acheter le ${card(g.buyable!.card).short}`, pid);
}

export function cancelBuy(g: Game, pid: string, now: number) {
  if (!g.buyRequests.includes(pid)) return;
  g.buyRequests = g.buyRequests.filter((x) => x !== pid);
  if (!g.buyRequests.length) g.buyEndsAt = null;
  log(g, now, `${seat(g, pid).name} renonce à l’achat`, pid);
}

/**
 * Attribue l'achat quand le chrono est fini et que le joueur dont c'est le tour a pioché
 * (il est prioritaire : s'il prend la carte, l'achat est annulé). `force` : il défausse, on attribue tout de suite.
 * Le gagnant est le demandeur le plus proche dans le sens du tour, pas le plus rapide.
 */
export function resolveBuy(g: Game, now: number, force = false, rng: Rng = Math.random): boolean {
  if (!g.buyRequests.length) return false;
  if (g.status !== 'playing' || !g.buyable || g.discard[g.discard.length - 1] !== g.buyable.card) {
    clearBuy(g);
    return true;
  }
  if (!force && (g.phase === 'draw' || g.buyEndsAt === null || now < g.buyEndsAt)) return false;
  const n = g.players.length;
  const dist = (id: string) => (g.players.findIndex((x) => x.id === id) - g.active + n) % n;
  const winner = g.buyRequests.filter((id) => buyError(g, id) === null).sort((a, b) => dist(a) - dist(b))[0];
  clearBuy(g);
  if (!winner) return true;
  buy(g, winner, now, rng);
  return true;
}

function buy(g: Game, pid: string, now: number, rng: Rng = Math.random) {
  const p = seat(g, pid);
  const bought = g.discard.pop()!;
  const extra = takeFromDeck(g, now, rng);
  p.hand.push(bought);
  if (extra) p.hand.push(extra);
  p.achats--;
  g.buyable = null;
  clearBuy(g);
  log(g, now, `${p.name} a acheté le ${card(bought).short}, ${plural(p.achats, 'achat')} restant${p.achats > 1 ? 's' : ''}`, p.id);
}

export function lay(g: Game, pid: string, groups: CardId[][], now: number) {
  requireTurn(g, pid, 'play');
  const p = seat(g, pid);
  if (p.laid) fail('Tu as déjà posé ton objectif.');
  const def = ROUNDS[g.roundIdx];
  const err = checkObjective(def, groups);
  if (err) fail(err);
  removeFromHand(p, groups.flat());
  for (const grp of groups) {
    const type = arrangeSuite(grp) ? 'suite' : 'brelan';
    g.melds.push({ id: `m${++g.meldSeq}`, owner: pid, type, cards: type === 'suite' ? laidOrder(grp) : arrangeMeld(type, grp) });
  }
  p.laid = true;
  log(g, now, `${p.name} a posé son objectif : ${def.goal}`, p.id);
  if (!p.hand.length) endRound(g, pid, now);
}

/**
 * Pourquoi ces cartes ne peuvent pas compléter cette combinaison, ou null si c'est permis.
 * Jokers : un seul par combinaison, et pour chaque type, une combinaison de l'objectif du joueur
 * qui l'a posée reste vierge (sans joker) jusqu'à la fin de la manche.
 */
export function addError(g: Pick<Game, 'melds'>, m: Meld, ids: CardId[]): string | null {
  if (!ids.length) return 'Sélectionne au moins une carte.';
  const next = m.cards.concat(ids);
  const ok = m.type === 'suite' ? growSuite(m.cards, ids).length > 0 : isBrelan(next);
  if (!ok && m.type === 'suite' && arrangeSuite(next)) return 'Le joker garde sa place dans cette suite : il ne change pas de bout.';
  if (!ok) return m.type === 'suite' ? 'Ces cartes ne prolongent pas cette suite.' : 'Ces cartes ne complètent pas ce brelan.';
  const jk = jokerCount(ids);
  if (!jk) return null;
  const kind = m.type === 'suite' ? 'suite' : 'brelan';
  if (jk > 1 || hasJoker(m.cards)) return `Un seul joker par combinaison : ce${kind === 'suite' ? 'tte' : ''} ${kind} en a déjà un.`;
  const otherClean = g.melds.some((x) => x !== m && x.owner === m.owner && x.type === m.type && !hasJoker(x.cards));
  if (!otherClean) return `Ce${kind === 'suite' ? 'tte' : ''} ${kind} doit rester sans joker jusqu’à la fin de la manche.`;
  return null;
}

/** La combinaison complétée ; `side` : le bout choisi pour le joker d'une suite. */
function grown(m: Meld, ids: CardId[], side?: Side): CardId[] {
  return m.type === 'suite' ? pickOrder(growSuite(m.cards, ids), side) : arrangeMeld(m.type, m.cards.concat(ids));
}

export function addToMeld(g: Game, pid: string, meldId: string, ids: CardId[], now: number, side?: Side) {
  requireTurn(g, pid, 'play');
  const p = seat(g, pid);
  if (!p.laid) fail('Pose d’abord ton objectif avant de compléter les combinaisons.');
  const m = g.melds.find((x) => x.id === meldId) ?? fail('Combinaison introuvable.');
  const err = addError(g, m, ids);
  if (err) fail(err);
  removeFromHand(p, ids);
  m.cards = grown(m, ids, side);
  const owner = g.players.find((x) => x.id === m.owner);
  log(g, now, `${p.name} a ajouté ${ids.map((id) => card(id).short).join(' ')} ${owner?.id === pid ? 'à sa combinaison' : `à la combinaison ${de(owner?.name ?? '?')}`}`, p.id);
  if (!p.hand.length) endRound(g, pid, now);
}

/** La combinaison une fois le joker remplacé par cette carte, ou null si la carte ne peut pas prendre sa place. */
export function withoutJoker(m: Meld, id: CardId): CardId[] | null {
  if (card(id).joker || !hasJoker(m.cards)) return null;
  const cards = m.cards.filter((c) => !card(c).joker).concat(id);
  // Un joker ne sort d'une suite que si elle est complète de l'as à l'as.
  if (m.type === 'suite') return cards.length === 14 ? arrangeSuite(cards) : null;
  return isBrelan(cards) ? arrangeMeld('brelan', cards) : null;
}

/** Pourquoi cette carte ne peut pas prendre la place du joker de `from` et l'envoyer dans `to`, ou null si c'est permis. */
export function exchangeError(g: Pick<Game, 'melds'>, from: Meld, id: CardId, to: Meld): string | null {
  if (!hasJoker(from.cards)) return 'Cette combinaison n’a pas de joker.';
  const cards = withoutJoker(from, id);
  if (!cards) {
    return from.type === 'suite'
      ? 'Un joker ne sort d’une suite que si elle est complète de l’as à l’as.'
      : 'Cette carte ne peut pas remplacer le joker de ce brelan.';
  }
  if (to.id === from.id) return 'Le joker doit aller dans une autre combinaison.';
  if (to.type !== from.type) return `Ce joker doit aller dans ${from.type === 'suite' ? 'une autre suite' : 'un autre brelan'}.`;
  // La combinaison que le joker quitte compte déjà comme vierge.
  const melds = g.melds.map((x) => (x.id === from.id ? { ...x, cards } : x));
  return addError({ melds }, melds.find((x) => x.id === to.id) ?? to, [from.cards.find((c) => card(c).joker)!]);
}

/** Combinaisons qui peuvent recevoir le joker de `from` si cette carte prend sa place. */
export function exchangeTargets(g: Pick<Game, 'melds'>, from: Meld, id: CardId): Meld[] {
  return withoutJoker(from, id) ? g.melds.filter((to) => exchangeError(g, from, id, to) === null) : [];
}

/** Échange de joker : la carte prend la place du joker, qui part aussitôt dans une autre combinaison du même type. */
export function exchangeJoker(g: Game, pid: string, fromId: string, id: CardId, toId: string, now: number, side?: Side) {
  requireTurn(g, pid, 'play');
  const p = seat(g, pid);
  if (!p.laid) fail('Pose d’abord ton objectif avant d’échanger un joker.');
  const from = g.melds.find((x) => x.id === fromId) ?? fail('Combinaison introuvable.');
  const to = g.melds.find((x) => x.id === toId) ?? fail('Combinaison introuvable.');
  if (!p.hand.includes(id)) fail('Cette carte n’est pas dans ta main.');
  const err = exchangeError(g, from, id, to);
  if (err) fail(err);
  const joker = from.cards.find((c) => card(c).joker)!;
  removeFromHand(p, [id]);
  from.cards = withoutJoker(from, id)!;
  to.cards = grown(to, [joker], side);
  const owner = g.players.find((x) => x.id === to.owner);
  const dest = to.type === 'suite' ? 'une suite' : 'un brelan';
  log(g, now, `${p.name} a posé le ${card(id).short} à la place d’un joker, déplacé dans ${owner?.id === pid ? (to.type === 'suite' ? 'sa suite' : 'son brelan') : `${dest} ${de(owner?.name ?? '?')}`}`, p.id);
  if (!p.hand.length) endRound(g, pid, now);
}

export function discard(g: Game, pid: string, id: CardId, now: number) {
  requireTurn(g, pid, 'play');
  const p = seat(g, pid);
  if (!p.hand.includes(id)) fail('Cette carte n’est pas dans ta main.');
  if (card(id).joker && p.hand.some((c) => !card(c).joker)) fail('Un joker ne se défausse pas.');
  // Un achat en attente est attribué avant que la carte soit recouverte.
  if (g.buyRequests.length) resolveBuy(g, now, true);
  removeFromHand(p, [id]);
  g.discard.push(id);
  g.buyable = { card: id, from: pid };
  if (!p.hand.length) {
    log(g, now, `${p.name} ferme le jeu avec le ${card(id).short}`, p.id);
    endRound(g, pid, now);
    return;
  }
  log(g, now, `${p.name} a défaussé le ${card(id).short}`, p.id);
  g.active = (g.active + 1) % g.players.length;
  g.phase = 'draw';
  g.turnEndsAt = g.timer ? now + TURN_SECONDS * 1000 : null;
  if (isBlocked(g)) {
    log(g, now, 'Plus personne ne peut vider sa main : la manche s’arrête');
    stopRound(g, 'blocked', now);
  }
}

/** Tour expiré (règle « 45 s par tour ») : pioche si besoin, puis défausse la carte piochée ou une autre. */
export function expireTurn(g: Game, now: number, rng: Rng = Math.random): boolean {
  if (g.status !== 'playing' || g.turnEndsAt === null || now < g.turnEndsAt) return false;
  log(g, now, `Temps écoulé pour ${g.players[g.active].name}`);
  playForActive(g, now, rng);
  return true;
}

/** Joueur déconnecté : l'hôte fait jouer son tour, avec la même règle que le chrono. */
export function skipTurn(g: Game, pid: string, now: number, rng: Rng = Math.random) {
  if (g.status !== 'playing' || g.vote || g.players[g.active].id !== pid) fail('Ce n’est pas son tour.');
  log(g, now, `L’hôte passe le tour ${de(seat(g, pid).name)}`);
  playForActive(g, now, rng);
}

function playForActive(g: Game, now: number, rng: Rng) {
  const p = g.players[g.active];
  if (g.phase === 'draw') {
    draw(g, p.id, 'deck', now, rng);
    if (g.status !== 'playing' || g.vote) return;
  }
  const last = p.hand[p.hand.length - 1];
  const pick = !card(last).joker ? last : p.hand.find((c) => !card(c).joker) ?? last;
  discard(g, p.id, pick, now);
}

function endRound(g: Game, winner: string | null, now: number) {
  g.roundWinner = winner;
  g.turnEndsAt = null;
  g.buyable = null;
  clearBuy(g);
  g.revealed = {};
  for (const p of g.players) {
    g.revealed[p.id] = p.hand.slice();
    p.scores.push(handPoints(p.hand));
  }
  g.status = g.roundIdx === ROUNDS.length - 1 ? 'finished' : 'roundOver';
  const w = winner ? seat(g, winner).name : null;
  log(g, now, w ? `${w} a vidé sa main : fin de la manche ${g.roundIdx + 1}` : `Fin de la manche ${g.roundIdx + 1}`);
}

/** Outil de développement : termine la manche en cours (pour voir l'écran des résultats). */
export function endRoundNow(g: Game, winner: string | null, now: number) {
  endRound(g, winner, now);
}

export function setNextReady(g: Game, pid: string, ready: boolean, now: number, rng: Rng = Math.random) {
  if (g.status !== 'roundOver') fail('Aucune manche à lancer.');
  seat(g, pid);
  g.nextReady = g.nextReady.filter((x) => x !== pid);
  if (ready) g.nextReady.push(pid);
  if (g.nextReady.length === g.players.length) startRound(g, g.roundIdx + 1, now, rng);
}

export function totals(g: Game): Record<string, number> {
  return Object.fromEntries(g.players.map((p) => [p.id, p.scores.reduce((a, b) => a + b, 0)]));
}

// ── Vue envoyée à un joueur : sa main seulement, le reste en nombres ──

export interface PlayerView {
  id: string;
  name: string;
  count: number;
  laid: boolean;
  achats: number;
  scores: number[];
  total: number;
}

export interface GameView {
  roundIdx: number;
  status: Game['status'];
  players: PlayerView[];
  activeId: string;
  phase: Game['phase'];
  hand: CardId[];
  deckCount: number;
  discardTop: CardId | null;
  melds: Meld[];
  /** Carte achetable par ce joueur maintenant, sinon null. */
  buyable: CardId | null;
  /** Joueurs qui veulent acheter la carte défaussée. */
  buyRequests: string[];
  buyEndsAt: number | null;
  turnEndsAt: number | null;
  roundWinner: string | null;
  revealed: Record<string, CardId[]> | null;
  nextReady: string[];
  log: LogLine[];
  /** Vote en cours : qui a répondu, et ma réponse. */
  vote?: { endsAt: number; voted: string[]; voters: number; mine: boolean | null } | null;
  endReason?: EndReason | null;
}

export function viewFor(g: Game, pid: string): GameView {
  const me = g.players.find((p) => p.id === pid);
  const t = totals(g);
  const top = g.discard[g.discard.length - 1] ?? null;
  const canBuy = !!me && g.status === 'playing' && !g.vote && !!g.buyable && g.buyable.card === top && g.buyable.from !== pid
    && g.players[g.active].id !== pid && me.achats > 0 && !me.laid;
  return {
    roundIdx: g.roundIdx,
    status: g.status,
    players: g.players.map((p) => ({ id: p.id, name: p.name, count: p.hand.length, laid: p.laid, achats: p.achats, scores: p.scores, total: t[p.id] })),
    activeId: g.players[g.active].id,
    phase: g.phase,
    hand: me ? me.hand.slice() : [],
    deckCount: g.deck.length,
    discardTop: top,
    // Copie : chez l’hôte, le moteur modifie ces listes sur place, et l’écran compare avec la vue d’avant.
    melds: g.melds.map((m) => ({ ...m, cards: m.cards.slice() })),
    buyable: canBuy ? top : null,
    buyRequests: g.buyRequests.slice(),
    buyEndsAt: g.buyEndsAt,
    turnEndsAt: g.turnEndsAt,
    roundWinner: g.roundWinner,
    revealed: g.revealed,
    nextReady: g.nextReady,
    log: g.log.slice(0, 12),
    vote: g.vote ? { endsAt: g.vote.endsAt, voted: Object.keys(g.vote.votes), voters: g.players.filter((p) => !p.bot).length, mine: g.vote.votes[pid] ?? null } : null,
    endReason: g.endReason ?? null,
  };
}
