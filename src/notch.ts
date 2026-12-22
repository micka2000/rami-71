/**
 * Côté de l'encoche d'un iPhone couché, noté sur la page (`data-encoche`) pour les marges de styles.css.
 * `window.orientation` : 90 quand le haut du téléphone est à gauche, -90 quand il est à droite.
 * Android donne déjà la bonne marge de chaque côté : on n'y touche pas.
 */
export function watchNotch() {
  if (!CSS.supports('-webkit-touch-callout', 'none')) return;
  const read = () => {
    const o = window.orientation;
    if (o === 90) document.documentElement.dataset.encoche = 'left';
    else if (o === -90 || o === 270) document.documentElement.dataset.encoche = 'right';
    else delete document.documentElement.dataset.encoche;
  };
  read();
  addEventListener('orientationchange', read);
  addEventListener('resize', read);
}
