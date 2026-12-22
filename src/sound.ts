// Effets sonores (Web Audio). Les sons enregistrés sont chargés juste après l'accueil ; en attendant,
// ou si le chargement échoue, le son synthétisé prend le relais. « Fin de manche » n'existe qu'en synthèse.
import buyUrl from './sounds/buy.wav?url';
import discardUrl from './sounds/discard.wav?url';
import drawUrl from './sounds/draw.wav?url';
import invalidUrl from './sounds/invalid.wav?url';
import layUrl from './sounds/lay.wav?url';
import turnUrl from './sounds/turn.wav?url';
import winUrl from './sounds/win.wav?url';
import bravoUrl from './sounds/bravo.wav?url';
import nonUrl from './sounds/non.wav?url';
import pfffUrl from './sounds/pfff.wav?url';
import tocUrl from './sounds/toc.wav?url';
import viteUrl from './sounds/vite.wav?url';
import type { Gesture } from '../shared/protocol';

const KEY = 'rami71-sfx';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  return localStorage.getItem(KEY) !== 'off';
}
export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
  if (on) { loadSounds(); loadGestureSounds(); }
}

function audio(): AudioContext | null {
  if (!soundOn()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'closed') ctx = new AudioContext();
    // « suspended », ou « interrupted » sur iPhone après un appel ou un écran verrouillé.
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Sur téléphone, le son ne démarre que pendant une vraie touche. Un tour qui commence ou la carte d'un autre
 * joueur n'en sont pas une : on débloque donc à chaque touche, tant que le son n'est pas en marche.
 */
export function unlockSound() {
  const wake = () => {
    if (ctx?.state === 'running') return;
    const c = audio();
    if (!c) return;
    // Un son vide joué pendant la touche : c'est lui qui ouvre la sortie audio sur iPhone.
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start();
  };
  for (const e of ['touchend', 'pointerup', 'click', 'keydown']) window.addEventListener(e, wake, { capture: true, passive: true });
}

/** Une note douce : attaque rapide, extinction exponentielle. */
function tone(c: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + at;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Bruit filtré : le frottement d'une carte sur le tapis. */
function swish(c: AudioContext, at: number, dur: number, vol: number, freq: number) {
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = 0.8;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(c.destination);
  src.start(c.currentTime + at);
}

export type Sfx = 'turn' | 'draw' | 'discard' | 'lay' | 'buy' | 'win' | 'roundEnd' | 'invalid' | Gesture;

const FILES: Partial<Record<Sfx, string>> = { turn: turnUrl, draw: drawUrl, discard: discardUrl, lay: layUrl, buy: buyUrl, win: winUrl, invalid: invalidUrl };
/** Les gestes n'ont pas de version synthétisée : sans leur fichier, seule la bulle s'affiche. */
const GESTURE_FILES: Record<Gesture, string> = { toc: tocUrl, bravo: bravoUrl, non: nonUrl, vite: viteUrl, pfff: pfffUrl };
const loaded: Partial<Record<Sfx, ArrayBuffer | AudioBuffer>> = {};
const asked = new Set<string>();

function load(files: Partial<Record<Sfx, string>>) {
  if (!soundOn()) return;
  for (const [s, url] of Object.entries(files) as [Sfx, string][]) {
    if (asked.has(url)) continue;
    asked.add(url);
    fetch(url).then((r) => (r.ok ? r.arrayBuffer() : undefined)).then((b) => { if (b) loaded[s] = b; }).catch(() => { asked.delete(url); });
  }
}
/** Sons du jeu, une seule fois (environ 350 Ko), sauf si le son est coupé. */
export const loadSounds = () => load(FILES);
/** Sons des gestes (environ 450 Ko), seulement une fois à la table. */
export const loadGestureSounds = () => load(GESTURE_FILES);

/** Joue le son enregistré s'il est là. Il est décodé à la première écoute. */
function sample(c: AudioContext, s: Sfx, vol: number): boolean {
  const b = loaded[s];
  if (!b) return false;
  const start = (buf: AudioBuffer) => {
    const src = c.createBufferSource();
    const g = c.createGain();
    src.buffer = buf;
    g.gain.value = vol;
    src.connect(g).connect(c.destination);
    src.start();
  };
  if (b instanceof AudioBuffer) start(b);
  else {
    delete loaded[s];
    c.decodeAudioData(b).then((buf) => { loaded[s] = buf; start(buf); }, () => { /* illisible : synthèse la prochaine fois */ });
  }
  return true;
}

export function play(s: Sfx, opts: { soft?: boolean } = {}) {
  const c = audio();
  if (!c) return;
  if (c.state === 'running') return sound(c, s, opts);
  // Pas encore débloqué : joué seulement s'il démarre aussitôt, sinon tous les sons en attente partiraient ensemble.
  const asked = performance.now();
  c.resume().then(() => { if (performance.now() - asked < 400) sound(c, s, opts); }, () => {});
}

function sound(c: AudioContext, s: Sfx, opts: { soft?: boolean }) {
  const v = opts.soft ? 0.5 : 1;
  if (sample(c, s, v)) return;
  switch (s) {
    case 'turn': tone(c, 660, 0, 0.25, 0.12 * v); tone(c, 880, 0.12, 0.3, 0.12 * v); break;
    case 'draw': swish(c, 0, 0.12, 0.5 * v, 2400); break;
    case 'discard': swish(c, 0, 0.09, 0.7 * v, 1400); tone(c, 140, 0, 0.08, 0.08 * v, 'triangle'); break;
    case 'lay': swish(c, 0, 0.1, 0.5 * v, 1800); [523, 659, 784].forEach((f, i) => tone(c, f, 0.06 + i * 0.07, 0.25, 0.08 * v, 'triangle')); break;
    case 'buy': tone(c, 988, 0, 0.12, 0.08 * v, 'square'); tone(c, 1319, 0.08, 0.3, 0.07 * v, 'square'); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(c, f, i * 0.11, 0.45, 0.1, 'triangle')); break;
    case 'roundEnd': tone(c, 523, 0, 0.3, 0.09, 'triangle'); tone(c, 392, 0.16, 0.45, 0.09, 'triangle'); break;
    case 'invalid': tone(c, 220, 0, 0.14, 0.07, 'sawtooth'); break;
  }
}
