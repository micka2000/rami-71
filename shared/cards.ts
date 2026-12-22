// Cartes, combinaisons et objectifs du Rami 71.
// Identifiant d'une carte : "<valeur><couleur>.<jeu>" (ex. "10H.1", "AS.0") ou "JK.<n>" pour un joker.

export type CardId = string;
export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
export type MeldType = 'suite' | 'brelan';

export const SUITS: Suit[] = ['S', 'H', 'C', 'D'];
export const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const SUIT_SYMBOL: Record<Suit, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };
const SUIT_NAME: Record<Suit, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
const RANK_NAME: Partial<Record<Rank, string>> = { A: 'As', J: 'Valet', Q: 'Dame', K: 'Roi' };

export interface Card {
  id: CardId;
  joker: boolean;
  rank: Rank | null;
  suit: Suit | null;
  /** Points comptés si la carte reste en main en fin de manche. */
  value: number;
  red: boolean;
  /** Valeur affichée sur la carte. */
  label: string;
  symbol: string;
  /** Nom court pour le journal, ex. "J♥". */
  short: string;
  /** Nom lisible par un lecteur d'écran. */
  aria: string;
}

export function card(id: CardId): Card {
  if (id.startsWith('JK')) {
    return { id, joker: true, rank: null, suit: null, value: 50, red: false, label: 'JK', symbol: '★', short: 'joker', aria: 'Joker' };
  }
  const base = id.split('.')[0];
  const rank = base.slice(0, -1) as Rank;
  const suit = base.slice(-1) as Suit;
  if (!RANKS.includes(rank) || !SUITS.includes(suit)) throw new Error(`Carte inconnue : ${id}`);
  const value = rank === 'A' || rank === 'J' || rank === 'Q' || rank === 'K' ? 10 : parseInt(rank, 10);
  const label = rank;
  return {
    id, joker: false, rank, suit, value,
    red: suit === 'H' || suit === 'D',
    label,
    symbol: SUIT_SYMBOL[suit],
    short: label + SUIT_SYMBOL[suit],
    aria: `${RANK_NAME[rank] ?? rank} de ${SUIT_NAME[suit]}`,
  };
}

/** Deux jeux de 52 cartes et 4 jokers : 108 cartes. */
export function fullDeck(): CardId[] {
  const out: CardId[] = [];
  for (const d of [0, 1]) for (const s of SUITS) for (const r of RANKS) out.push(`${r}${s}.${d}`);
  for (let j = 1; j <= 4; j++) out.push(`JK.${j}`);
  return out;
}

export function handPoints(ids: CardId[]): number {
  return ids.reduce((a, id) => a + card(id).value, 0);
}

/** Couleurs présentes dans la main, noires et rouges en alternance même quand il en manque une. */
function alternatingSuits(ids: CardId[]): Suit[] {
  const has = new Set(ids.map((id) => card(id).suit));
  const suits = SUITS.filter((s) => has.has(s));
  const black = suits.filter((s) => s === 'S' || s === 'C');
  const red = suits.filter((s) => s === 'H' || s === 'D');
  const [first, second] = red.length > black.length ? [red, black] : [black, red];
  return first.flatMap((s, i) => (second[i] ? [s, second[i]] : [s]));
}

export function sortHand(ids: CardId[], mode: 'suit' | 'rank'): CardId[] {
  const suits = mode === 'suit' ? alternatingSuits(ids) : SUITS;
  const key = (id: CardId): [number, number] => {
    const c = card(id);
    if (c.joker) return [99, 99];
    const r = RANKS.indexOf(c.rank!);
    const s = suits.indexOf(c.suit!);
    return mode === 'suit' ? [s, r] : [r, s];
  };
  return ids.slice().sort((a, b) => {
    const ka = key(a), kb = key(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || a.localeCompare(b);
  });
}

/** Ordre choisi par le joueur. Les cartes qu'il n'a pas encore rangées (pioche, achat) arrivent à droite. */
export function manualHand(ids: CardId[], order: CardId[]): CardId[] {
  const hand = new Set(ids), known = new Set(order);
  return [...order.filter((id) => hand.has(id)), ...ids.filter((id) => !known.has(id))];
}

/** Déplace une carte juste avant `before`, ou tout à droite si `before` est null. */
export function moveCard(ids: CardId[], id: CardId, before: CardId | null): CardId[] {
  const rest = ids.filter((x) => x !== id);
  const at = before === null ? -1 : rest.indexOf(before);
  return at < 0 ? [...rest, id] : [...rest.slice(0, at), id, ...rest.slice(at)];
}

const POS: Record<Rank, number> = { A: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10, J: 11, Q: 12, K: 13 };

/** Il faut plus de cartes naturelles que de jokers dans une combinaison. */
function jokerBalanceOk(ids: CardId[]): boolean {
  const j = ids.filter((id) => card(id).joker).length;
  return ids.length - j > j;
}

/**
 * Suite : 4 cartes ou plus qui se suivent, même couleur. L'as se place en bas (A-2-3-4)
 * ou en haut (J-Q-K-A). Seule la suite complète de 14 cartes a un as à chaque bout.
 * Renvoie les cartes dans l'ordre, jokers placés, ou null si ce n'est pas une suite.
 */
export function arrangeSuite(ids: CardId[]): CardId[] | null {
  const len = ids.length;
  if (len < 4 || len > 14 || !jokerBalanceOk(ids)) return null;
  const cards = ids.map(card);
  const nat = cards.filter((c) => !c.joker);
  const jokers = cards.filter((c) => c.joker);
  if (nat.some((c) => c.suit !== nat[0].suit)) return null;
  if (len === 14) {
    const at = new Map<number, CardId>();
    for (const c of nat) {
      const p = c.rank === 'A' && at.has(1) ? 14 : POS[c.rank!];
      if (at.has(p)) return null;
      at.set(p, c.id);
    }
    const js = jokers.map((c) => c.id);
    return Array.from({ length: 14 }, (_, i) => at.get(i + 1) ?? js.shift()!);
  }
  for (const aceHigh of [false, true]) {
    const lo = aceHigh ? 2 : 1;
    const hi = aceHigh ? 14 : 13;
    const pos = nat.map((c) => (c.rank === 'A' && aceHigh ? 14 : POS[c.rank!]));
    if (new Set(pos).size !== pos.length) continue;
    const mn = Math.min(...pos), mx = Math.max(...pos);
    const start = Math.min(mn, hi - len + 1);
    if (start < lo || start < mx - len + 1) continue;
    const at = new Map(pos.map((p, i) => [p, nat[i].id]));
    const js = jokers.map((c) => c.id);
    const out: CardId[] = [];
    for (let p = start; p < start + len; p++) out.push(at.get(p) ?? js.shift()!);
    return out;
  }
  return null;
}

/** Position de la première carte d'une suite rangée (as en bas : 1). */
function suiteStart(cards: CardId[]): number {
  const i = cards.findIndex((id) => !card(id).joker && card(id).rank !== 'A');
  return i < 0 ? 1 : POS[card(cards[i]).rank!] - i;
}

const samePlace = (a: CardId[], b: CardId[]) => a.length === b.length && a.every((id, i) => id === b[i]);

/** Rangements possibles d'une suite. Un joker qui ne comble aucun trou peut aller en bas ou en haut : bas d'abord. */
export function suiteOrders(ids: CardId[]): CardId[][] {
  const base = arrangeSuite(ids);
  if (!base || ids.length === 14 || !hasJoker(ids)) return base ? [base] : [];
  const nat = base.filter((id) => !card(id).joker);
  const joker = base.find((id) => card(id).joker)!;
  if (jokerCount(ids) > 1 || (base[0] !== joker && base.at(-1) !== joker)) return [base];
  return [[joker, ...nat], [...nat, joker]].filter((o) => {
    const s = suiteStart(o), end = s + o.length - 1;
    const low = card(o[0]).rank === 'A', high = card(o.at(-1)!).rank === 'A';
    return s >= 1 && end <= 14 && !(s === 1 && end === 14) && (!low || s === 1) && (!high || end === 14);
  });
}

/**
 * Rangements possibles d'une suite posée quand on y ajoute des cartes. Les cartes posées ne bougent pas.
 * Le joker garde sa place, sauf si une carte la prend : au milieu, il part au bout choisi ;
 * à un bout, il continue dans le même sens, et ne passe à l'autre bout que si le sien est arrivé à l'as.
 */
export function growSuite(cur: CardId[], add: CardId[]): CardId[][] {
  const all = suiteOrders(cur.concat(add));
  if (!all.length || !hasJoker(cur) || jokerCount(add)) return all;
  const j = cur.findIndex((id) => card(id).joker);
  const at = suiteStart(cur) + j;
  const spot = (o: CardId[]) => suiteStart(o) + o.findIndex((id) => card(id).joker);
  const taken = add.some((id) => POS[card(id).rank!] === at || (card(id).rank === 'A' && at === 14));
  if (!taken) return all.filter((o) => spot(o) === at || o.length === 14);
  if (j > 0 && j < cur.length - 1) return all;
  const same = all.filter((o) => card(j === 0 ? o[0] : o.at(-1)!).joker);
  return same.length ? same : all;
}

export type Side = 'low' | 'high';
/** Le rangement voulu ; sans choix, le joker va en haut. */
export function pickOrder(orders: CardId[][], side?: Side): CardId[] {
  return side === 'low' ? orders[0] : orders[orders.length - 1];
}

/** Une suite préparée par le joueur garde son ordre s'il est permis. */
export function laidOrder(ids: CardId[]): CardId[] {
  const orders = suiteOrders(ids);
  return orders.find((o) => samePlace(o, ids)) ?? pickOrder(orders);
}

/** La carte dont le joker tient la place dans une suite rangée, par exemple « 6♥ ». */
export function jokerStands(o: CardId[]): string {
  const i = o.findIndex((id) => card(id).joker);
  const nat = card(o.find((id) => !card(id).joker)!);
  const p = suiteStart(o) + i;
  return `${p === 14 ? 'A' : RANKS[p - 1]}${nat.symbol}`;
}

export function isSuite(ids: CardId[]): boolean {
  return arrangeSuite(ids) !== null;
}

/** Brelan : 3 ou 4 cartes de même valeur, couleurs toutes différentes. */
export function isBrelan(ids: CardId[]): boolean {
  if (ids.length < 3 || ids.length > 4 || !jokerBalanceOk(ids)) return false;
  const nat = ids.map(card).filter((c) => !c.joker);
  if (nat.some((c) => c.rank !== nat[0].rank)) return false;
  return new Set(nat.map((c) => c.suit)).size === nat.length;
}

export function meldType(ids: CardId[]): MeldType | null {
  if (isSuite(ids)) return 'suite';
  if (isBrelan(ids)) return 'brelan';
  return null;
}

export function hasJoker(ids: CardId[]): boolean {
  return ids.some((id) => card(id).joker);
}

/** Ordre d'affichage d'une combinaison posée. */
export function arrangeMeld(type: MeldType, ids: CardId[]): CardId[] {
  if (type === 'suite') return arrangeSuite(ids) ?? ids;
  return sortHand(ids, 'suit');
}

export interface RoundDef {
  goal: string;
  brelans: number;
  suites: number;
  cards: number;
}

export const ROUNDS: RoundDef[] = [
  { goal: '2 suites', brelans: 0, suites: 2, cards: 12 },
  { goal: '2 brelans, 1 suite', brelans: 2, suites: 1, cards: 12 },
  { goal: '2 suites, 1 brelan', brelans: 1, suites: 2, cards: 12 },
  { goal: '3 suites', brelans: 0, suites: 3, cards: 14 },
  { goal: '3 brelans, 1 suite', brelans: 3, suites: 1, cards: 14 },
  { goal: '3 suites, 1 brelan', brelans: 1, suites: 3, cards: 14 },
  { goal: '4 suites', brelans: 0, suites: 4, cards: 14 },
];

export interface SlotDef {
  type: MeldType;
  joker: boolean;
}

/**
 * Emplacements de l'objectif : pour chaque type, une combinaison reste sans joker,
 * les autres l'acceptent. Les brelans d'abord, puis les suites.
 */
export function slotDefs(round: RoundDef): SlotDef[] {
  const out: SlotDef[] = [];
  for (const [type, n] of [['brelan', round.brelans], ['suite', round.suites]] as const) {
    for (let i = 0; i < n; i++) out.push({ type, joker: i < n - 1 });
  }
  return out;
}

export function jokerCount(ids: CardId[]): number {
  return ids.filter((id) => card(id).joker).length;
}

/** Vérifie qu'un ensemble de combinaisons remplit l'objectif de la manche. Renvoie un message d'erreur ou null. */
export function checkObjective(round: RoundDef, groups: CardId[][]): string | null {
  if (groups.some((g) => jokerCount(g) > 1)) return 'Un seul joker par combinaison.';
  const count = { suite: 0, brelan: 0 };
  const clean = { suite: 0, brelan: 0 };
  for (const g of groups) {
    const t = meldType(g);
    if (!t) return 'Une des combinaisons n’est ni une suite ni un brelan.';
    count[t]++;
    if (!hasJoker(g)) clean[t]++;
  }
  if (count.suite !== round.suites || count.brelan !== round.brelans) return `L’objectif de la manche est : ${round.goal}.`;
  if ((round.suites > 0 && clean.suite < 1) || (round.brelans > 0 && clean.brelan < 1)) {
    return 'Une combinaison de chaque type doit rester sans joker.';
  }
  return null;
}
