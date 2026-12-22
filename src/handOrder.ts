import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { manualHand, moveCard, sortHand, type CardId } from '../shared/cards';

/** Tris proposés. Le dernier garde l'ordre choisi par le joueur. */
export const SORT_TABS = [{ label: 'Par couleur' }, { label: 'Par valeur' }, { label: 'À la main' }];
const MANUAL = 2;
const KEY = 'rami71-hand-order';
/** Au-delà de cette distance, le geste déplace la carte au lieu de la choisir. */
const THRESHOLD = 8;
/** En deçà, si la carte n'a pas changé de place, c'était un toucher un peu tremblant : il la choisit. */
const TREMBLE = 24;

interface Saved { room: string; round: number; sort: number; order: CardId[] }
function load(room: string, round: number, hand: CardId[]): { sort: number; order: CardId[] } {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (s && s.room === room) {
      if (s.round === round) return { sort: s.sort, order: s.order };
      // Nouvelle manche : on repart d'une main triée, que le joueur range à sa façon.
      return { sort: s.sort, order: s.sort === MANUAL ? sortHand(hand, 'suit') : [] };
    }
  } catch { /* navigation privée */ }
  return { sort: 0, order: [] };
}

interface Drag { id: CardId; dx: number; dy: number; to: number }

/** Ordre des cartes en main : tri automatique, ou rangement par glisser-déposer (Maj + flèches au clavier). */
export function useHandOrder(o: { room: string; round: number; hand: CardId[]; hidden: Set<CardId>; zoom: number; twoRows: boolean }) {
  const [state, setState] = useState(() => load(o.room, o.round, o.hand));
  const { sort, order } = state;
  const [drag, setDrag] = useState<Drag | null>(null);
  const [moved, setMoved] = useState('');
  const all = sort === MANUAL ? manualHand(o.hand, order) : sortHand(o.hand, sort === 0 ? 'suit' : 'rank');
  const ids = all.filter((id) => !o.hidden.has(id));

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ room: o.room, round: o.round, sort, order } satisfies Saved)); } catch { /* navigation privée */ }
  }, [o.room, o.round, sort, order]);

  const round = useRef(o.round);
  const handKey = o.hand.join();
  useEffect(() => {
    if (round.current !== o.round) {
      round.current = o.round;
      setState((s) => ({ ...s, order: s.sort === MANUAL ? sortHand(o.hand, 'suit') : [] }));
      return;
    }
    // Une carte partie puis reprise revient à droite, pas à son ancienne place.
    setState((s) => (s.order.every((id) => o.hand.includes(id)) ? s : { ...s, order: s.order.filter((id) => o.hand.includes(id)) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handKey, o.round]);

  function setSort(next: number) {
    setState((s) => ({ sort: next, order: next === MANUAL && !s.order.length ? all : s.order }));
  }
  function place(id: CardId, to: number) {
    const rest = ids.filter((x) => x !== id);
    setState({ sort: MANUAL, order: moveCard(all, id, rest[to] ?? null) });
    setMoved(`Carte en position ${to + 1} sur ${ids.length}`);
  }

  const latest = useRef({ ids, place, zoom: o.zoom, twoRows: o.twoRows });
  latest.current = { ids, place, zoom: o.zoom, twoRows: o.twoRows };
  /** Heure du dernier glisser : sur téléphone, le clic peut suivre avec un peu de retard. */
  const draggedAt = useRef(-Infinity);
  const stop = useRef<(() => void) | null>(null);
  // La main change pendant le geste (pioche automatique, achat) : on l'abandonne.
  const shown = ids.join();
  useEffect(() => () => stop.current?.(), [shown]);

  function onPointerDown(e: ReactPointerEvent<HTMLElement>, id: CardId) {
    if (e.button !== 0 || !e.isPrimary) return;
    stop.current?.();
    draggedAt.current = -Infinity;
    const { clientX: x0, clientY: y0, pointerId } = e;
    const box = e.currentTarget.closest('.hand-cards');
    if (!box) return;
    let slots: { x: number; y: number }[] = [];
    let to = -1, far = 0;
    const begin = () => {
      const rects = [...box.querySelectorAll<HTMLElement>('.pcard--hand')].map((el) => ({ id: el.dataset.card, r: el.getBoundingClientRect() }));
      // Centre de la partie visible de chaque carte : la suivante la recouvre.
      slots = rects.map(({ id: cid, r }, i) => {
        const next = rects[i + 1]?.r;
        const w = next && next.left > r.left ? Math.min(r.width, next.left - r.left) : r.width;
        return { cid, x: r.left + w / 2, y: r.top + r.height / 2, h: r.height };
      }).filter((s) => s.cid !== id);
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      far = Math.max(far, Math.hypot(dx, dy));
      if (to < 0) {
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        begin();
      }
      const { zoom, twoRows } = latest.current;
      if (twoRows && slots.length) {
        const top = Math.min(...slots.map((s) => s.y)), bottom = Math.max(...slots.map((s) => s.y));
        const mid = (top + bottom) / 2, low = bottom - top > 30 && ev.clientY > mid;
        to = slots.filter((s) => (bottom - top > 30 && s.y > mid ? low && s.x < ev.clientX : low || s.x < ev.clientX)).length;
      } else to = slots.filter((s) => s.x < ev.clientX).length;
      setDrag({ id, dx: dx / zoom, dy: twoRows ? dy / zoom : Math.max(-24, Math.min(8, dy / zoom)), to });
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', esc, true);
      stop.current = null;
      setDrag(null);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const target = to;
      end();
      if (target < 0) return;
      const l = latest.current;
      const changed = l.ids.includes(id) && l.ids.indexOf(id) !== target;
      // Le clic qui suit le relâchement ne doit pas choisir la carte.
      if (changed || far >= TREMBLE) draggedAt.current = performance.now();
      if (changed) l.place(id, target);
    };
    const cancel = (ev: PointerEvent) => { if (ev.pointerId === pointerId) end(); };
    const esc = (ev: globalThis.KeyboardEvent) => { if (ev.key === 'Escape' && to >= 0) { ev.stopPropagation(); end(); } };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', esc, true);
    stop.current = end;
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>, id: CardId) {
    if (!e.shiftKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const to = ids.indexOf(id) + (e.key === 'ArrowLeft' ? -1 : 1);
    if (to < 0 || to >= ids.length) return;
    place(id, to);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`.pcard--hand[data-card="${id}"]`)?.focus());
  }

  /** Décalage d'une carte pendant le geste : la carte tenue suit le doigt, les autres lui ouvrent une place. */
  function shift(id: CardId): { x: number; y: number; held: boolean } {
    if (!drag) return { x: 0, y: 0, held: false };
    if (drag.id === id) return { x: drag.dx, y: drag.dy, held: true };
    const i = ids.filter((x) => x !== drag.id).indexOf(id);
    if (i === drag.to) return { x: 12, y: 0, held: false };
    if (i === drag.to - 1) return { x: -12, y: 0, held: false };
    return { x: 0, y: 0, held: false };
  }

  return { ids, sort, setSort, shift, moved, wasDragged: () => performance.now() - draggedAt.current < 400, bind: (id: CardId) => ({ onPointerDown: (e: ReactPointerEvent<HTMLElement>) => onPointerDown(e, id), onKeyDown: (e: KeyboardEvent<HTMLElement>) => onKeyDown(e, id) }) };
}
