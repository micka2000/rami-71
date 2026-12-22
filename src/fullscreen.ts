import { useEffect, useState } from 'react';
import { notify } from './net';

type FsDocument = Document & { webkitFullscreenElement?: Element | null; webkitFullscreenEnabled?: boolean; webkitExitFullscreen?: () => void };
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => void };

const doc = document as FsDocument;
const current = () => doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;

/** Déjà ouvert depuis l'écran d'accueil : il n'y a plus de barres à masquer. */
export function standalone() {
  return matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** `native` : le navigateur sait le faire. `install` : iPhone, il faut passer par l'écran d'accueil.
 *  `app` : tablette sans cette fonction (jeu installé sur iPad, navigateur d'une messagerie) : le jeu passe seul à la vue plein tapis. */
export type FullscreenMode = 'native' | 'install' | 'app' | null;

/** Vue plein tapis demandée sans l'aide du navigateur. Partagée par tous les boutons, gardée d'une manche à l'autre. */
let appOn = false;
const APP_EVENT = 'rami71-fullscreen';
function setApp(on: boolean) { appOn = on; document.dispatchEvent(new Event(APP_EVENT)); }
const TABLET = Math.min(screen.width, screen.height) >= 600;

function mode(): FullscreenMode {
  if (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) return 'native';
  if (/iPhone|iPod/.test(navigator.userAgent)) return standalone() ? null : 'install';
  return TABLET ? 'app' : null;
}

export const INSTALL_HELP = 'Dans Safari, touche Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite Rami 71 depuis son icône.';

function toggleApp() {
  setApp(!appOn);
  if (appOn && matchMedia('(orientation: portrait)').matches) notify({ variant: 'blue', title: 'Plein écran', message: 'Tourne ta tablette en largeur pour voir la table en grand.' });
}

async function toggle(kind: FullscreenMode) {
  if (kind === 'install') { notify({ variant: 'blue', title: 'Plein écran sur iPhone', message: INSTALL_HELP }); return; }
  if (kind === 'app' || appOn) { toggleApp(); return; }
  const root = document.documentElement as FsElement;
  try {
    if (current()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
    else await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen?.());
  } catch {
    if (TABLET) toggleApp();
    else notify({ variant: 'blue', title: 'Plein écran impossible', message: 'Ton navigateur l’a refusé.' });
  }
}

export function useFullscreen() {
  const [kind] = useState(mode);
  const [on, setOn] = useState(() => appOn || !!current());
  useEffect(() => {
    const sync = () => setOn(appOn || !!current());
    document.addEventListener(APP_EVENT, sync);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener(APP_EVENT, sync);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);
  return { kind, on, label: on ? 'Quitter le plein écran' : 'Plein écran', toggle: () => { void toggle(kind); } };
}
