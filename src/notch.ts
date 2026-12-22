/**
 * Côté de l'encoche d'un iPhone couché, noté sur la page (`data-encoche`) pour les marges de styles.css.
 * `window.orientation` : 90 quand le haut du téléphone est à gauche, -90 quand il est à droite.
 * Android donne déjà la bonne marge de chaque côté : on n'y touche pas.
 */
export function watchNotch() {
  if (!CSS.supports('-webkit-touch-callout', 'none')) return;
  const read = () => {
    const o = window.orientation ?? screen.orientation?.angle;
    if (o === 90) document.documentElement.dataset.encoche = 'left';
    else if (o === -90 || o === 270) document.documentElement.dataset.encoche = 'right';
    else delete document.documentElement.dataset.encoche;
  };
  read();
  // Pendant la rotation, l'ancien angle peut encore être donné : on relit une fois l'écran posé.
  // La page peut aussi rester décalée sous la table : les touches tombaient alors à côté des boutons du bord.
  const settle = () => {
    read();
    if (document.querySelector('.flat, .tt') && !document.activeElement?.matches('input')) scrollTo(0, 0);
  };
  const again = () => { settle(); setTimeout(settle, 150); setTimeout(settle, 600); };
  addEventListener('orientationchange', again);
  addEventListener('resize', again);
  addEventListener('pageshow', again);
}

/** Table plein écran : les barres du téléphone prennent la couleur du tapis. Rend la couleur du jeu en partant. */
export function barsFollowFelt() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const home = meta.content;
  const root = document.documentElement;
  const sync = () => { meta.content = getComputedStyle(root).getPropertyValue('--felt').trim() || home; };
  sync();
  const watch = new MutationObserver(sync);
  watch.observe(root, { attributes: true, attributeFilter: ['data-tapis'] });
  return () => { watch.disconnect(); meta.content = home; };
}
