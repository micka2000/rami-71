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

/** `native` : le navigateur sait le faire. `install` : iPhone, il faut passer par l'écran d'accueil. */
export type FullscreenMode = 'native' | 'install' | null;

function mode(): FullscreenMode {
  if (doc.fullscreenEnabled || doc.webkitFullscreenEnabled) return 'native';
  if (standalone()) return null;
  return /iPhone|iPod/.test(navigator.userAgent) ? 'install' : null;
}

export const INSTALL_HELP = 'Dans Safari, touche Partager, puis « Sur l’écran d’accueil ». Ouvre ensuite Rami 71 depuis son icône.';

async function toggle(kind: FullscreenMode) {
  if (kind === 'install') { notify({ variant: 'blue', title: 'Plein écran sur iPhone', message: INSTALL_HELP }); return; }
  const root = document.documentElement as FsElement;
  try {
    if (current()) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
    else await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen?.());
  } catch {
    notify({ variant: 'blue', title: 'Plein écran impossible', message: 'Ton navigateur l’a refusé.' });
  }
}

export function useFullscreen() {
  const [kind] = useState(mode);
  const [on, setOn] = useState(() => !!current());
  useEffect(() => {
    const sync = () => setOn(!!current());
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);
  return { kind, on, label: on ? 'Quitter le plein écran' : 'Plein écran', toggle: () => { void toggle(kind); } };
}
