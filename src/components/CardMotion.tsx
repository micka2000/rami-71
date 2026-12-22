import { Component, createRef } from 'react';
import type { CardId } from '../../shared/cards';
import type { GameView } from '../../shared/game';

/** Durée d'un coup, et décalage entre deux cartes posées ensemble. */
export const MOVE_MS = 340;
const GAP_MS = 55;
const ARC = 24, LIFT = 0.07, TWIST = 4;
const EASE = 'cubic-bezier(0.3, 0.6, 0.25, 1)';

/** Centre, largeur et angle d'une carte, dans les mesures de la table (avant agrandissement). */
interface Spot { x: number; y: number; w: number; r: number }
interface Before { cards: Map<CardId, Spot>; pile: Spot | null; pileFace: HTMLElement | null; deck: Spot | null }
interface Props { game: GameView; you: string; zoom: number }

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Les coups joués depuis la vue précédente, le plus ancien en premier. */
function played(before: GameView, now: GameView) {
  const last = before.log[0];
  const i = last ? now.log.findIndex((l) => l.at === last.at && l.text === last.text) : -1;
  return (i < 0 ? now.log.filter((l) => l.at > (last?.at ?? 0)) : now.log.slice(0, i)).slice().reverse();
}

/**
 * Le mouvement des cartes : piocher, prendre, acheter, défausser, poser, compléter.
 * Une classe, pour `getSnapshotBeforeUpdate` : il faut les positions juste avant que la table change.
 * Une copie de la carte vole au-dessus de la table, avec `transform` seulement ; la vraie carte est déjà
 * en place, invisible le temps du trajet. Rien n'attend la fin du mouvement pour jouer.
 */
export class CardMotion extends Component<Props> {
  layer = createRef<HTMLDivElement>();

  private spot = (el: HTMLElement): Spot => {
    const b = el.getBoundingClientRect(), z = this.props.zoom;
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { x: (b.left + b.width / 2) / z, y: (b.top + b.height / 2) / z, w: el.offsetWidth, r: Math.atan2(m.b, m.a) * 180 / Math.PI };
  };
  private find = (q: string) => this.layer.current?.parentElement?.querySelector<HTMLElement>(q) ?? null;
  private meldCard = (id: CardId) => this.find(`.meld [data-card="${CSS.escape(id)}"]`);
  private handCard = (id: CardId) => this.find(`.hand-cards [data-card="${CSS.escape(id)}"]`);

  getSnapshotBeforeUpdate(prev: Props): Before | null {
    const a = prev.game, b = this.props.game;
    const root = this.layer.current?.parentElement;
    if (a === b || !root || a.roundIdx !== b.roundIdx || a.status !== 'playing' || document.hidden || calm()) return null;
    if (a.log[0]?.at === b.log[0]?.at && a.log[0]?.text === b.log[0]?.text) return null;
    const cards = new Map<CardId, Spot>();
    // Le menu et les règles dessinent aussi des cartes. La main passe en dernier : c'est elle qui compte.
    for (const el of root.querySelectorAll<HTMLElement>('[data-card]')) {
      if (!el.closest('.flat-menu, .mb-modal')) cards.set(el.dataset.card!, this.spot(el));
    }
    for (const el of root.querySelectorAll<HTMLElement>('.hand-cards [data-card], .meld [data-card]')) cards.set(el.dataset.card!, this.spot(el));
    const pile = this.find('.pcard--pile'), deck = this.find('.deck');
    return { cards, pile: pile && this.spot(pile), pileFace: pile && a.discardTop !== b.discardTop ? copy(pile) : null, deck: deck && this.spot(deck) };
  }

  componentDidUpdate(prev: Props, _state: unknown, from: Before | null) {
    if (!from || !from.deck) return;
    const { game, you } = this.props, old = prev.game;
    const lines = played(old, game);
    const by = (re: RegExp) => lines.find((l) => l.who && re.test(l.text))?.who;
    const seat = (id: string | undefined): Spot | null => {
      const el = id === you ? this.find('.hand-cards') : id ? this.find(`[data-seat="${CSS.escape(id)}"]`) : null;
      return el && { ...this.spot(el), w: id === you ? from.deck!.w : from.deck!.w * 0.35, r: 0 };
    };

    // Ma main : ce qui arrive, puis les autres cartes qui se décalent.
    const had = new Set(old.hand);
    let n = 0;
    for (const id of game.hand) {
      const el = this.handCard(id);
      if (!el) continue;
      if (!had.has(id)) {
        const taken = old.discardTop === id && !!from.pile;
        this.fly(el, taken ? from.pile! : from.deck, this.spot(el), { wait: n++ * GAP_MS, flip: !taken, hide: el });
      } else {
        const was = from.cards.get(id);
        if (!was || el.classList.contains('is-held')) continue;
        const to = this.spot(el), dx = was.x - to.x, dy = was.y - to.y;
        // Au-delà, la carte revient d'une combinaison préparée : elle n'était pas dans la main.
        if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 260, easing: EASE });
      }
    }

    // Un adversaire prend une carte : la mienne est déjà traitée au-dessus.
    const drew = by(/a pioché une carte|pioche dans le paquet/), took = by(/a pris le /), bought = by(/ a acheté le /);
    for (const id of new Set([drew, bought])) if (id && id !== you) { const to = seat(id); if (to) this.fly(null, from.deck, to, { fade: true }); }
    for (const id of [took, bought]) if (id && id !== you && from.pile && from.pileFace) { const to = seat(id); if (to) this.fly(from.pileFace, from.pile, to, { fade: true }); }

    // Défausse : la nouvelle carte du dessus, par-dessus l'ancienne.
    const threw = by(/ a défaussé le | ferme le jeu avec /);
    const pile = this.find('.pcard--pile');
    if (threw && pile && game.discardTop) {
      const start = from.cards.get(game.discardTop) ?? seat(threw);
      const wait = drew === threw || took === threw ? MOVE_MS * 0.7 : 0;
      const to = this.spot(pile);
      if (start) {
        if (old.discardTop && !took && !bought && from.pileFace && from.pile) this.rest(from.pileFace, from.pile, wait + MOVE_MS);
        this.fly(pile, start, to, { wait, flip: threw !== you, hide: pile });
      }
    }

    // Combinaisons : les cartes posées ou ajoutées, et le joker qui change de place.
    const where = new Map(old.melds.flatMap((m) => m.cards.map((id) => [id, m.id] as const)));
    const moved = game.melds.flatMap((m) => m.cards.filter((id) => where.get(id) !== m.id).map((id) => ({ id, m })));
    const layer = by(/a posé son objectif|a ajouté|à la place d’un joker/);
    const gap = Math.min(GAP_MS, 400 / Math.max(1, moved.length));
    moved.forEach(({ id, m }, i) => {
      const el = this.meldCard(id);
      const start = from.cards.get(id) ?? seat(layer ?? m.owner);
      if (el && start) this.fly(el, start, this.clamp(el), { wait: i * gap, hide: el });
    });
  }

  /** Une combinaison qui a défilé hors de sa zone : on vise le bord, pas l'extérieur de la table. */
  private clamp(el: HTMLElement): Spot {
    const to = this.spot(el), box = el.closest('.flat__melds, .flat__mine, .tt__melds, .tt__goal-list')?.getBoundingClientRect(), z = this.props.zoom;
    if (!box) return to;
    return { ...to, y: Math.min(box.bottom / z, Math.max(box.top / z, to.y)) };
  }

  private ghost(face: HTMLElement | null, base: Spot) {
    const box = document.createElement('div');
    box.className = 'motion__card';
    const w = face ? base.w : this.find('.deck')!.offsetWidth;
    const h = Math.round(w * 1.44);
    box.style.cssText = `width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px`;
    const turn = box.appendChild(document.createElement('div'));
    turn.className = 'motion__turn';
    if (face) turn.appendChild(face.isConnected ? copy(face) : face.cloneNode(true));
    const back = turn.appendChild(document.createElement('span'));
    back.className = 'back motion__back';
    if (!face) back.style.transform = 'none';
    this.layer.current!.appendChild(box);
    return { box, turn, w };
  }

  /** L'ancienne carte de la défausse reste visible pendant que la nouvelle arrive. */
  private rest(face: HTMLElement, at: Spot, ms: number) {
    const { box } = this.ghost(face, at);
    box.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) rotate(${at.r}deg)`;
    setTimeout(() => box.remove(), ms);
  }

  private fly(face: HTMLElement | null, from: Spot, to: Spot, o: { wait?: number; flip?: boolean; fade?: boolean; hide?: HTMLElement }) {
    const { box, turn, w } = this.ghost(face, face === o.hide ? to : from);
    const wait = o.wait ?? 0, s0 = from.w / w, s1 = to.w / w;
    const path = Array.from({ length: 11 }, (_, i) => {
      const p = i / 10, up = 4 * p * (1 - p);
      const x = from.x + (to.x - from.x) * p, y = from.y + (to.y - from.y) * p - ARC * up;
      const r = from.r + (to.r - from.r) * p + TWIST * up * Math.sign(to.x - from.x), s = s0 + (s1 - s0) * p + LIFT * up;
      return { transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r.toFixed(2)}deg) scale(${s.toFixed(3)})`, opacity: o.fade && p > 0.8 ? (1 - p) * 5 : 1 };
    });
    const timing = { duration: MOVE_MS, delay: wait, easing: EASE, fill: 'both' as const };
    if (o.flip) turn.animate([{ transform: 'perspective(700px) rotateY(180deg)' }, { transform: 'perspective(700px) rotateY(0deg)' }], timing);
    o.hide?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: wait + MOVE_MS });
    const done = () => box.remove();
    box.animate(path, timing).finished.then(done, done);
  }

  render() { return <div ref={this.layer} className="motion" aria-hidden="true" {...{ inert: '' }} />; }
}

/** Copie d'une carte avec ses mesures : hors de la table, les tailles réglées par son contenant ne s'appliquent plus. */
function copy(el: HTMLElement): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  const from = [el, ...el.querySelectorAll<HTMLElement>('.pcard__corner, .pcard__rank, .pcard__pip, .pcard__foot')];
  const to = [c, ...c.querySelectorAll<HTMLElement>('.pcard__corner, .pcard__rank, .pcard__pip, .pcard__foot')];
  from.forEach((f, i) => {
    const s = getComputedStyle(f), t = to[i].style;
    t.fontSize = s.fontSize; t.padding = s.padding; t.letterSpacing = s.letterSpacing;
    if (f !== el) { t.width = s.width; t.minWidth = '0'; t.display = s.display; t.gap = s.gap; if (!f.matches('.pcard__rank, .pcard__corner')) t.height = s.height; }
  });
  c.classList.remove('is-live', 'is-fresh', 'is-next', 'is-held');
  c.removeAttribute('data-card');
  c.removeAttribute('aria-pressed');
  Object.assign(c.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', margin: '0', transform: 'none', translate: 'none', zIndex: 'auto', opacity: '1', transition: 'none', backfaceVisibility: 'hidden' });
  return c;
}
