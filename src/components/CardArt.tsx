import { memo } from 'react';
import type { Card } from '../../shared/cards';

/** Couleurs du jeu, dessinées dans un carré de -10 à 10. */
const SUIT_PATH: Record<string, string> = {
  '♥': 'M0 9.5C-3 5.5-10 1.5-10-4C-10-7.6-7.6-9.5-5-9.5C-2.6-9.5-.8-8 0-5.8C.8-8 2.6-9.5 5-9.5C7.6-9.5 10-7.6 10-4C10 1.5 3 5.5 0 9.5Z',
  '♦': 'M0-10.5L8 0L0 10.5L-8 0Z',
  '♠': 'M0-10C3-5 9.5-1.4 9.5 3.4C9.5 6.4 7.5 8 5.3 8C3.5 8 1.9 7.1 1 5.6C1.3 7.6 2 9 3.4 10H-3.4C-2 9-1.3 7.6-1 5.6C-1.9 7.1-3.5 8-5.3 8C-7.5 8-9.5 6.4-9.5 3.4C-9.5-1.4-3-5 0-10Z',
  '♣': 'M0-10a4.7 4.7 0 1 1 0 9.4a4.7 4.7 0 1 1 0-9.4ZM-5.1-2.4a4.7 4.7 0 1 1 0 9.4a4.7 4.7 0 1 1 0-9.4ZM5.1-2.4a4.7 4.7 0 1 1 0 9.4a4.7 4.7 0 1 1 0-9.4ZM-1.5-2H1.5V4C1.5 7 2.2 8.8 3.6 10H-3.6C-2.2 8.8-1.5 7-1.5 4Z',
};
SUIT_PATH['★'] = `M${star(10, 4.2).map(([x, y]) => `${x} ${y}`).join('L')}Z`;

function star(R: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r : R;
    return [+(Math.cos(a) * d).toFixed(2), +(Math.sin(a) * d).toFixed(2)];
  });
}

export function Pip({ symbol, className }: { symbol: string; className: string }) {
  return <svg aria-hidden="true" focusable="false" viewBox="-10.5 -10.5 21 21" className={className}><path d={SUIT_PATH[symbol]} fill="currentColor" /></svg>;
}

// Le dessin est décalé à droite : le coin gauche reste au rang, seule partie visible quand les cartes se chevauchent.
const L = 49, C = 67, R = 85;
type Spot = [x: number, y: number];
const pair = (y: number): Spot[] => [[L, y], [R, y]];
const SPOTS: Record<string, Spot[]> = {
  2: [[C, 28], [C, 112]],
  3: [[C, 28], [C, 70], [C, 112]],
  4: [...pair(28), ...pair(112)],
  5: [...pair(28), [C, 70], ...pair(112)],
  6: [...pair(28), ...pair(70), ...pair(112)],
  7: [...pair(28), [C, 49], ...pair(70), ...pair(112)],
  8: [...pair(28), [C, 49], ...pair(70), [C, 91], ...pair(112)],
  9: [...pair(26), ...pair(55), [C, 70], ...pair(85), ...pair(114)],
  10: [...pair(26), [C, 40], ...pair(55), ...pair(85), [C, 100], ...pair(114)],
};

// TINT suit le tapis choisi (styles.css).
const TINT = 'var(--card-tint)', INK = 'var(--color-ink)', OLIVE = 'var(--color-olive)', DARK = 'var(--color-olive-dark)', DEEP = 'var(--color-olive-deep)';

/** Une demi-figure, du haut (-62) à la taille (0). L'autre moitié est la même, tournée. */
const HALF: Record<string, JSX.Element> = {
  J: <>
    <path d="M-27-46V0H-31V-50Z" fill={DARK} />
    <path d="M-29-22L-12-26H12L27-14V0H-29Z" fill={TINT} />
    <path d="M12-26L27-14V0H18V-16Z" fill={INK} />
    <path d="M-8-26H9L1-12Z" fill={OLIVE} />
    <path d="M-25-22L-15-25L14 0H-2Z" fill={INK} />
    <path d="M-8-44H8V-24H-6V-29L-8-31L-12-33L-8-38Z" fill={OLIVE} />
    <path d="M3-44H12V-31Q15-24 9-24Q3-25 3-33Z" fill={DEEP} />
    <path d="M-12-47Q-15-57 0-58Q16-59 15-49L13-46H-11Z" fill={TINT} />
    <path d="M-11-47H13V-43.5H-11Z" fill={INK} />
    <path d="M6-50Q12-63 24-62Q21-51 6-50Z" fill={DARK} />
  </>,
  Q: <>
    <circle cx="4" cy="-44" r="17" fill={TINT} />
    <path d="M-13-26C-17-48-9-57 0-57C9-57 17-48 13-26L28-12V0H-28V-12Z" fill={INK} />
    <path d="M-20-14Q0-24 20-14L26 0H-26Z" fill={TINT} />
    <path d="M-28-12Q-13-12-12 0H-28ZM28-12Q13-12 12 0H28Z" fill={DARK} />
    <path d="M-13-26Q0-16 13-26L16-19Q0-5-16-19Z" fill={OLIVE} />
    <ellipse cx="0" cy="-38" rx="10" ry="13" fill={OLIVE} />
    <path d="M-10-38C-10-55 10-55 10-38Q8-46 0-47Q-8-46-10-38Z" fill={DEEP} />
    <path d="M-9-52L-7-61L-3-56L0-63L3-56L7-61L9-52Q0-56-9-52Z" fill={DARK} />
  </>,
  K: <>
    <path d="M22-54L24.5-58V-18H22Z" fill={OLIVE} /><path d="M24.5-58L27-54V-18H24.5Z" fill={TINT} />
    <path d="M-12-26H12L30-14V0H-30V-14Z" fill={TINT} />
    <path d="M-30-14L-19-21.5V0H-30ZM30-14L19-21.5V0H30Z" fill={INK} />
    <path d="M-19-21.5L-14-25Q-9-12-12 0H-19ZM19-21.5L14-25Q9-12 12 0H19Z" fill={DARK} />
    <path d="M-8-26H8L6 0H-6Z" fill={OLIVE} />
    <path d="M18-19H31V-15.5H18Z" fill={INK} />
    <path d="M-10-45H10L11-30H-11Z" fill={OLIVE} />
    <path d="M-11-34H-5Q0-30 5-34H11Q13-18 0-15Q-13-18-11-34Z" fill={DEEP} />
    <path d="M-15-62L-9-55L-5-62L0-55L5-62L9-55L15-62L12-46H-12Z" fill={TINT} />
    <path d="M-12-48H12V-44.5H-12Z" fill={INK} />
  </>,
};

const STAR = star(29, 11.5);

/** Le dessin d'une carte, sans son coin. Repère de 100 sur 140. */
export const CardArt = memo(function CardArt(c: Pick<Card, 'joker' | 'label' | 'symbol'>) {
  let art;
  if (c.joker) {
    art = <g transform={`translate(${C - 2} 72)`}>{STAR.map(([x, y], i) => {
      const [x2, y2] = STAR[(i + 1) % 10];
      return <path key={i} d={`M0 0L${x} ${y}L${x2} ${y2}Z`} fill={i % 2 ? OLIVE : DEEP} />;
    })}</g>;
  } else if (HALF[c.label]) {
    art = <g transform={`translate(${C - 2} 72)`}>{HALF[c.label]}<g transform="rotate(180)">{HALF[c.label]}</g>{c.label === 'K' && <path d="M0-7L5 0L0 7L-5 0Z" fill={TINT} />}</g>;
  } else if (c.label === 'A') {
    art = <path d={SUIT_PATH[c.symbol]} transform={`translate(${C - 2} 72) scale(2.7)`} fill="currentColor" />;
  } else {
    art = (SPOTS[c.label] ?? []).map(([x, y]) => <path key={`${x}-${y}`} d={SUIT_PATH[c.symbol]} transform={`translate(${x} ${y}) scale(${y > 71 ? -0.82 : 0.82})`} fill="currentColor" />);
  }
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 100 140" className="pcard__art">{art}</svg>;
});
