import { useEffect, useState } from 'react';
import { standalone } from './fullscreen';

/** Chrome sur Android le donne quand le jeu peut être installé. Il ne sert qu'une fois. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> };
let ready: InstallPrompt | null = null;
let installed = false;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((w) => w());

const ua = navigator.userAgent;
/** L'appareil où l'on propose d'installer le jeu. Un ordinateur ou une tablette Android ouvre le jeu directement. */
export type Phone = 'ios' | 'ipad' | 'android';
/** Safari sur iPad se présente comme un Mac : seul l'écran tactile les distingue. */
const IPAD = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const PHONE: Phone | null = /iPhone|iPod/.test(ua) ? 'ios' : IPAD ? 'ipad' : /Android/.test(ua) && /Mobile/.test(ua) ? 'android' : null;

/** À appeler au démarrage : Chrome peut envoyer l'événement avant le premier affichage. */
export function watchInstall() {
  if (PHONE !== 'android') return;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ready = e as InstallPrompt; tell(); });
  addEventListener('appinstalled', () => { installed = true; ready = null; tell(); });
}

/** Safari sur iPhone ou iPad : on joue depuis l'icône, le pop-up d'installation ne se ferme pas. Les autres navigateurs
 *  d'Apple (Chrome, celui d'une messagerie) ne savent pas toujours l'ajouter : là, il se ferme. */
export const MUST_INSTALL = (PHONE === 'ios' || PHONE === 'ipad') && /Version\/[\d.]+ .*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram/.test(ua);

export function useInstall() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const w = () => redraw((n) => n + 1);
    watchers.add(w);
    return () => { watchers.delete(w); };
  }, []);
  const phone = standalone() || installed ? null : PHONE;
  return {
    phone,
    /** Ouvre la fenêtre d'installation du téléphone. Faux si le navigateur ne l'a pas proposée. */
    prompt: () => {
      const p = ready;
      if (!p) return false;
      ready = null;
      void p.prompt();
      return true;
    },
  };
}
