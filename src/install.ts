import { useEffect, useState } from 'react';
import { standalone } from './fullscreen';

/** Chrome sur Android le donne quand le jeu peut être installé. Il ne sert qu'une fois. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> };
let ready: InstallPrompt | null = null;
let installed = false;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((w) => w());

const ua = navigator.userAgent;
/** Téléphone seulement : un ordinateur ou une tablette ouvre le jeu directement. */
const PHONE: 'ios' | 'android' | null = /iPhone|iPod/.test(ua) ? 'ios' : /Android/.test(ua) && /Mobile/.test(ua) ? 'android' : null;

/** À appeler au démarrage : Chrome peut envoyer l'événement avant le premier affichage. */
export function watchInstall() {
  if (PHONE !== 'android') return;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ready = e as InstallPrompt; tell(); });
  addEventListener('appinstalled', () => { installed = true; ready = null; tell(); });
}

/** Safari sur iPhone : on joue depuis l'icône, le pop-up d'installation ne se ferme pas. Les autres navigateurs
 *  de l'iPhone (Chrome, celui d'une messagerie) ne savent pas toujours l'ajouter : là, il se ferme. */
export const MUST_INSTALL = PHONE === 'ios' && /Version\/[\d.]+ .*Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|GSA|FBAN|FBAV|Instagram/.test(ua);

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
