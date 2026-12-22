import { useEffect, useRef, useState } from 'react';
import type { CardId } from '../../shared/cards';
import { CardFace } from './PlayingCard';

const HANDS: CardId[][] = [
  ['AS.0', 'KH.0', 'QS.0', 'JD.0', '10C.0'],
  ['5H.0', '6H.0', '7H.0', '8H.0', 'JK.1'],
  ['9S.0', '9H.0', '9D.0', 'KC.0', 'QD.0'],
];
const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const IN = 'cubic-bezier(0.5, 0, 0.75, 0)';
const at = (x: number, y: number, r: number, s = 1) => `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${r}deg) scale(${s})`;

/** Fond de l'accueil : le jeu distribue aux quatre joueurs, ramasse, et recommence. Seul `transform` bouge. */
export function Deal() {
  const box = useRef<HTMLDivElement | null>(null);
  const [round, setRound] = useState(0);
  const [size, setSize] = useState('');

  useEffect(() => {
    const el = box.current!;
    let width = 0;
    const seen = new ResizeObserver(() => {
      // Le clavier du téléphone réduit la hauteur : on ne redistribue pas pendant la saisie. Une rotation change la largeur.
      if (el.clientWidth === width && document.activeElement instanceof HTMLInputElement) return;
      width = el.clientWidth;
      setSize(`${el.clientWidth}x${el.clientHeight}`);
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  useEffect(() => {
    if (!size) return;
    const el = box.current!;
    const W = el.clientWidth, H = el.clientHeight;
    const cards = [...el.children] as HTMLElement[];
    const w = cards[0].offsetWidth, h = cards[0].offsetHeight;
    const small = W < 600, low = H < 450;
    const cx = W / 2 - w / 2, cy = H / 2 - h / 2;
    const panel = document.querySelector('.lobby__panel')?.getBoundingClientRect().top ?? 0;
    const seats: ((i: number) => string)[] = [
      (i) => at(cx + (i - 2) * w * 0.62, H - h * (low ? 0.3 : 0.62) + (i - 2) ** 2 * 4, (i - 2) * 6),
      (i) => at(-w * (small ? 0.72 : 0.35), cy + (i - 2) * w * 0.34, 90 + (i - 2) * 5),
      (i) => at(cx + (i - 2) * w * 0.4, small ? panel - h * 0.58 : -h * (low ? 0.62 : 0.42), 180 - (i - 2) * 5),
      (i) => at(W - w * (small ? 0.28 : 0.65), cy + (i - 2) * w * 0.34, -90 - (i - 2) * 5),
    ];
    const home = at(cx, cy, 0, 0.9);
    const spot = cards.map((_, k) => seats[Math.floor(k / 5)](k % 5));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cards.forEach((c, k) => { c.style.transform = spot[k]; });
      return;
    }
    const moves: Animation[] = [];
    // Une carte à chacun, dans le sens horaire, ma main en dernier.
    cards.forEach((c, k) => {
      const seat = Math.floor(k / 5), turn = (k % 5) * 4 + ((seat + 3) % 4);
      moves.push(c.animate([{ transform: home }, { transform: spot[k] }], { duration: 650, delay: turn * 75, easing: OUT, fill: 'both' }));
    });
    const gather = setTimeout(() => cards.forEach((c, k) => {
      moves.push(c.animate([{ transform: spot[k] }, { transform: home }], { duration: 480, delay: k * 22, easing: IN, fill: 'both' }));
    }), 7600);
    const again = setTimeout(() => setRound((r) => r + 1), 8800);
    return () => { clearTimeout(gather); clearTimeout(again); moves.forEach((m) => m.cancel()); };
  }, [size, round]);

  return (
    <div className="deal" aria-hidden="true" ref={box}>
      {HANDS[round % HANDS.length].map((id, i) => <div key={i} className="deal__card"><CardFace id={id} /></div>)}
      {Array.from({ length: 15 }, (_, i) => <div key={i + 5} className="deal__card"><span className="back" /></div>)}
    </div>
  );
}
