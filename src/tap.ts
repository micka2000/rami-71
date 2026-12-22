/**
 * Boutons au doigt : ils agissent dès que le doigt se lève. Sur téléphone, le navigateur ne fabrique le clic
 * qu'ensuite ; il peut le retarder (attente d'un double toucher) ou le garder pour lui (effet de survol
 * sur iPhone), et il faut alors toucher deux fois. Les cartes de la main ont leurs propres gestes (handOrder.ts).
 */
const SLOP = 12;
const nameOf = (b: HTMLButtonElement) => `${b.getAttribute('aria-label') ?? ''}|${b.textContent}`;

export function fastTaps() {
  let from: { x: number; y: number; button: HTMLButtonElement; name: string } | null = null;
  document.addEventListener('touchstart', (e) => {
    const button = e.touches.length === 1 && e.target instanceof Element ? e.target.closest('button') : null;
    from = button && !button.classList.contains('pcard--hand') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, button, name: nameOf(button) } : null;
  }, { passive: true, capture: true });
  document.addEventListener('touchcancel', () => { from = null; }, { passive: true });
  document.addEventListener('touchend', (e) => {
    const f = from;
    from = null;
    const t = e.changedTouches[0];
    // Défilement, doigt qui a glissé ou bouton disparu : on laisse faire le navigateur.
    if (!f || !t || e.touches.length || !e.cancelable || e.defaultPrevented || !f.button.isConnected) return;
    if (Math.hypot(t.clientX - f.x, t.clientY - f.y) > SLOP) return;
    // Le bouton a changé de rôle sous le doigt (« Acheter » devenu « Piocher ») : la touche visait l'ancien.
    if (nameOf(f.button) !== f.name) { e.preventDefault(); return; }
    e.preventDefault(); // pas de deuxième clic derrière
    f.button.click();
  }, { passive: false });
}
