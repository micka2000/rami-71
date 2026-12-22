import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Logo } from './Logo';
import { CardFace } from './PlayingCard';
import type { Phone } from '../install';

const path = (d: string) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const SHARE = path('M12 15V3M8 6.5 12 3l4 3.5M6 10H5v11h14V10h-1');
const STAR = path('M12 4l2.5 5 5.5.8-4 3.9.9 5.5L12 16.6 7.1 19.2l.9-5.5-4-3.9 5.5-.8z');
const TAB = path('M4 5h16v14H4zM4 10h16');
const COPY = path('M8 8h12v12H8zM16 8V4H4v12h4');
const PLUS = path('M5 5h14v14H5zM12 9v6M9 12h6');
const MORE = path('M6 9l6 6 6-6');

const STEPS = [
  'Dans Safari, touche ••• puis Partager. Parfois, Partager est déjà en bas de l’écran.',
  'Touche « En voir plus » (View More) pour dérouler la liste.',
  'Choisis « Sur l’écran d’accueil ».',
  'Laisse « Ouvrir comme app web » activé, puis touche Ajouter.',
  'Lance Rami 71 depuis son icône : plus de barres autour du jeu.',
];
/** iPad : Partager est dans la barre du haut, et tout s'ouvre depuis ce coin. */
const PAD_STEPS = ['Dans Safari, touche Partager (le carré avec une flèche), en haut à droite.', 'Si tu ne vois pas « Sur l’écran d’accueil », touche « En voir plus » (View More).', ...STEPS.slice(2)];
/** Chaque image : ce qui est ouvert, où est le doigt (en %), sa durée, l'étape, et si le doigt appuie. */
type Frame = [show: string, x: number, y: number, ms: number, step: number, tap?: true];
const FRAMES: Frame[] = [
  ['', 50, 60, 900, 0], ['', 88, 93, 700, 0, true], ['menu', 45, 67.5, 900, 0], ['menu', 45, 67.5, 350, 0, true],
  ['share', 45, 74, 900, 1], ['share', 45, 81.5, 1000, 1], ['share', 45, 81.5, 400, 1, true],
  ['share more', 45, 81.5, 900, 2], ['share more', 45, 74, 900, 2], ['share more', 45, 74, 400, 2, true],
  ['add', 85, 41, 1700, 3], ['add', 85, 41, 400, 3, true],
  ['home', 60, 60, 1300, 4], ['home', 38, 24, 800, 4], ['home', 38, 24, 300, 4, true], ['app', 75, 85, 2600, 4],
];
const PAD_FRAMES: Frame[] = [
  ['', 50, 65, 1000, 0], ['', 92.5, 9.5, 900, 0], ['', 92.5, 9.5, 350, 0, true],
  ['share', 74, 70, 1500, 1], ['share', 74, 70, 400, 1, true],
  ['share more', 74, 70, 600, 2], ['share more', 74, 57, 1200, 2], ['share more', 74, 57, 400, 2, true],
  ['add', 69, 24, 1700, 3], ['add', 69, 24, 400, 3, true],
  ['home', 60, 65, 1300, 4], ['home', 84, 18, 800, 4], ['home', 84, 18, 300, 4, true], ['app', 75, 85, 2600, 4],
];
const lasts = (frames: Frame[]) => frames.reduce((n, f) => n + f[3], 0);

function Line({ icon, children, hot }: { icon: ReactNode; children: ReactNode; hot?: boolean }) {
  return <div className={`guide__line${hot ? ' is-hot' : ''}`}>{icon}{children}</div>;
}

/** L'appareil animé : comment ajouter le jeu à l'écran d'accueil d'un iPhone ou d'un iPad. */
function Guide({ pad }: { pad: boolean }) {
  const frames = pad ? PAD_FRAMES : FRAMES, steps = pad ? PAD_STEPS : STEPS;
  const [i, setI] = useState(0);
  const [show, x, y, ms, step, tap] = frames[i];
  useEffect(() => {
    const t = setTimeout(() => setI((n) => (n + 1) % frames.length), ms);
    return () => clearTimeout(t);
  }, [i, ms, frames]);
  return (
    <>
      <div className={`guide${pad ? ' guide--pad' : ''}`} aria-hidden="true">
        <div className={`guide__screen ${show.split(' ').map((s) => s && `is-${s}`).join(' ')}${tap ? ' is-tap' : ''}`}>
          <div className="guide__site"><Logo /><b>Rami 71</b></div>
          <div className="guide__bar"><span>‹</span><span>rami-71</span><span>{pad ? SHARE : '•••'}</span></div>
          <div className="guide__menu"><Line icon={SHARE} hot>Partager</Line><Line icon={STAR}>Ajouter un signet</Line><Line icon={TAB}>Nouvel onglet</Line></div>
          <div className="guide__share">
            <div className="guide__top"><Logo />Rami 71</div>
            <Line icon={COPY}>Copier</Line><Line icon={STAR}>Ajouter aux favoris</Line><Line icon={TAB}>Ajouter une note</Line>
            <div className="guide__swap"><Line icon={MORE} hot>En voir plus</Line><div><Line icon={PLUS} hot>Sur l’écran d’accueil</Line><Line icon={STAR}>Ajouter un signet</Line></div></div>
          </div>
          <div className="guide__add">
            <div className="guide__head"><span>✕</span>Écran d’accueil<em>Ajouter</em></div>
            <div className="guide__row"><Logo />Rami 71</div>
            <div className="guide__row">Ouvrir comme app web<i /></div>
          </div>
          <div className="guide__home"><i /><i /><i /><i /><i /><Logo /></div>
          <div className="guide__app"><p>À toi de jouer !</p>{['KH.0', 'AS.0', 'JK.1'].map((id) => <div key={id} className="guide__card"><CardFace id={id} /></div>)}</div>
          <div className="guide__finger" style={{ left: `${x}%`, top: `${y}%`, opacity: show === 'app' ? 0 : 1 }} />
        </div>
      </div>
      <div className="sheet__step">
        <p><b>{step + 1}</b><span>{steps[step]}</span></p>
        <div className="sheet__bar"><i style={{ transform: `scaleX(${lasts(frames.slice(0, i + 1)) / lasts(frames)})`, transitionDuration: `${i ? ms : 0}ms` }} /></div>
      </div>
    </>
  );
}

/** Pop-up d'installation. iPhone et iPad : les étapes animées. Android : seulement si le navigateur n'a pas sa propre fenêtre. */
export function InstallSheet({ phone, onClose }: { phone: Phone; /** Absent : le pop-up ne se ferme pas. */ onClose?: () => void }) {
  const box = useRef<HTMLDivElement | null>(null);
  const later = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    const hold = () => (later.current ?? box.current)?.focus({ preventScroll: true });
    hold();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose?.();
      if (e.key === 'Tab') { e.preventDefault(); hold(); } // un bouton au plus
    };
    addEventListener('keydown', key);
    return () => { removeEventListener('keydown', key); back?.focus?.({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="sheet" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`sheet__box is-${phone}`} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="sheet-title">
        <h2 id="sheet-title">Ajoute Rami 71 à ton écran d’accueil</h2>
        <p className="sheet__why">Pour une meilleure expérience de jeu : tout l’écran pour la table, sans les barres du navigateur.</p>
        {phone !== 'android'
          ? <><Guide pad={phone === 'ipad'} /><ol className="mb-visually-hidden">{(phone === 'ipad' ? PAD_STEPS : STEPS).map((s) => <li key={s}>{s}</li>)}</ol></>
          : <p className="sheet__how">Dans Chrome, touche ⋮ en haut à droite, puis « Ajouter à l’écran d’accueil ».</p>}
        {onClose && <button type="button" className="lb lb--line" ref={later} onClick={onClose}>{phone === 'android' ? 'Compris' : 'Plus tard'}</button>}
      </div>
    </div>
  );
}
