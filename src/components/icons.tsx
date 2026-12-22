/** Icônes absentes de MBDS, au même trait. */
function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}

export const MenuIcon = () => <Glyph d="M4 6h16M4 12h16M4 18h16" />;
export const FullscreenIcon = ({ on }: { on: boolean }) => (
  <Glyph d={on ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
);
