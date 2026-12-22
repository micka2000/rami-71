import { useEffect, useRef, useState } from 'react';
import { GESTURES, GESTURE_GAP_MS, type Gesture } from '../../shared/protocol';
import { gesturesOn, send, setGesturesOn } from '../net';
import { loadGestureSounds } from '../sound';

export const GESTURE_NAMES: Record<Gesture, string> = { toc: 'Toc toc', bravo: 'Bravo', non: 'Non mais !', vite: 'Dépêche-toi', pfff: 'Pfff' };
const PATHS: Record<Gesture | 'mute' | 'unmute', string> = {
  toc: 'M6 7h12v6a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3zM9 7v4M12 7v4M15 7v4M5 21h14M3 17l-1-1.5M21 17l1-1.5',
  bravo: 'M11 20H8l-4-6 1.6-1.2L8 15V7.5a1.5 1.5 0 0 1 3 0zM13 20h3l4-6-1.6-1.2L16 15V7.5a1.5 1.5 0 0 0-3 0zM12 1v2M7 2l1 1.6M17 2l-1 1.6',
  non: 'M4 4h16v11h-8l-4 4v-4H4zM12 7v4M12 13v.01',
  vite: 'M7 3h10M7 21h10M8 3v3l4 6-4 6v3M16 3v3l-4 6 4 6v3',
  pfff: 'M3 9h10a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h6',
  mute: 'M4 4h16v11h-8l-4 4v-4H4zM9 7l6 5M15 7l-6 5',
  unmute: 'M4 4h16v11h-8l-4 4v-4H4zM8 9.5h8',
};
function Glyph({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d={d} /></svg>;
}

/** Geste d'un joueur, près de son siège (ou sous le bouton pour les siens). */
export function GestureBubble({ g }: { g: { id: number; kind: Gesture } | undefined }) {
  if (!g) return null;
  return <span key={g.id} className={`gesture gesture--${g.kind}`}><Glyph d={PATHS[g.kind]} />{GESTURE_NAMES[g.kind]}</span>;
}

/** Bouton des gestes : ouvre les cinq choix, une touche envoie. */
export function GestureButton({ mine, canHurry }: { mine: { id: number; kind: Gesture } | undefined; /** Quelqu'un d'autre est en train de jouer. */ canHurry: boolean }) {
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [on, setOn] = useState(gesturesOn);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(loadGestureSounds, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setWaiting(false), GESTURE_GAP_MS + 100);
    return () => clearTimeout(t);
  }, [waiting]);
  function close() {
    setOpen(false);
    btn.current?.focus();
  }
  return (
    <div className="gestures" ref={box} onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <button ref={btn} type="button" className="gestures__btn" aria-label="Faire un geste" title="Faire un geste" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}><Glyph d={PATHS.toc} /></button>
      {open && (
        <div className={`gestures__pal${waiting ? ' is-waiting' : ''}`} role="dialog" aria-label="Gestes">
          {GESTURES.map((k) => (
            <button key={k} type="button" disabled={waiting || (k === 'vite' && !canHurry)} onClick={() => { send({ type: 'gesture', kind: k }); setWaiting(true); close(); }}>
              <Glyph d={PATHS[k]} />{GESTURE_NAMES[k]}
            </button>
          ))}
          <button type="button" className="gestures__mute" aria-label={on ? 'Couper les gestes des autres' : 'Réactiver les gestes des autres'} onClick={() => { setGesturesOn(!on); setOn(!on); close(); }}>
            <Glyph d={on ? PATHS.mute : PATHS.unmute} />{on ? 'Couper' : 'Réactiver'}
          </button>
        </div>
      )}
      <GestureBubble g={mine} />
    </div>
  );
}
