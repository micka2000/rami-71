import { useEffect } from 'react';

// GitHub Pages fait garder la page 10 minutes par le navigateur. Ouvert depuis l'écran d'accueil d'un
// téléphone, le jeu n'a pas de bouton pour recharger et peut rester sur l'ancienne version, même après
// avoir été fermé. On demande donc la page au réseau, et on recharge si le script publié a changé.
const TRIED = 'rami71.update';
const SCRIPT = /assets\/index-[\w-]+\.js/;
const EVERY_MS = 30_000;
let last = 0;

async function check(idle: () => boolean) {
  if (Date.now() - last < EVERY_MS) return;
  last = Date.now();
  try {
    const current = [...document.scripts].map((s) => s.src.match(SCRIPT)?.[0]).find(Boolean);
    // `reload` : ignore la copie gardée, puis la remplace.
    const res = await fetch(import.meta.env.BASE_URL, { cache: 'reload' });
    const latest = res.ok ? (await res.text()).match(SCRIPT)?.[0] : undefined;
    if (!current || !latest || latest === current) return;
    // Jamais pendant une partie, une saisie, ni deux fois pour la même version.
    if (!idle() || document.activeElement instanceof HTMLInputElement || sessionStorage.getItem(TRIED) === latest) return;
    sessionStorage.setItem(TRIED, latest);
    const url = new URL(location.href);
    url.searchParams.set('maj', latest.slice(13, -3));
    location.replace(url);
  } catch { /* hors ligne : on garde la version présente */ }
}

/** Passe à la dernière version à l'ouverture, au retour dans le jeu et en quittant une salle. */
export function useLatestVersion(idle: boolean) {
  useEffect(() => {
    if (!import.meta.env.PROD || !idle) return;
    let on = true;
    const url = new URL(location.href);
    if (url.searchParams.has('maj')) {
      url.searchParams.delete('maj');
      history.replaceState(null, '', url);
    }
    const run = () => { if (document.visibilityState === 'visible') void check(() => on); };
    run();
    document.addEventListener('visibilitychange', run);
    // iPhone : page ressortie de la mémoire telle quelle.
    window.addEventListener('pageshow', run);
    return () => {
      on = false;
      document.removeEventListener('visibilitychange', run);
      window.removeEventListener('pageshow', run);
    };
  }, [idle]);
}
