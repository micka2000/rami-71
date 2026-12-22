/** Icônes absentes de MBDS, au même trait. */
function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

export const Icon = {
  sort: <Glyph d="M4 7h11M4 12h8M4 17h5M18 6v12M15 15l3 3 3-3" />,
  soundOn: <Glyph d="M5 9v6h4l5 4V5L9 9zM18 9a4 4 0 0 1 0 6" />,
  soundOff: <Glyph d="M5 9v6h4l5 4V5L9 9zM18 10l4 4M22 10l-4 4" />,
  rules: <Glyph d="M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM9 9h6M9 13h6" />,
  bug: <Glyph d="M8 9h8v6a4 4 0 0 1-8 0zM9 9a3 3 0 0 1 6 0M4 8l4 3M20 8l-4 3M4 19l4-3M20 19l-4-3M3 13h5M16 13h5" />,
  leave: <Glyph d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />,
  open: <Glyph d="M15 5l-7 7 7 7" />,
  shut: <Glyph d="M9 5l7 7-7 7" />,
};

/** Bouton du bas du menu, téléphone couché : une icône et un mot. */
export function Tool({ icon, text, label = text, href, tone, onClick, pressed }: { icon: JSX.Element; text: string; label?: string; href?: string; tone?: 'leave'; onClick?: () => void; pressed?: boolean }) {
  const cls = `tool${tone ? ` tool--${tone}` : ''}`;
  if (href) return <a className={cls} href={href} target="_blank" rel="noopener" aria-label={label}>{icon}{text}</a>;
  return <button type="button" className={cls} aria-label={label} aria-pressed={pressed} onClick={onClick}>{icon}{text}</button>;
}

export const MenuIcon = () => <Glyph d="M4 6h16M4 12h16M4 18h16" />;
export const FullscreenIcon = ({ on }: { on: boolean }) => (
  <Glyph d={on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
);
