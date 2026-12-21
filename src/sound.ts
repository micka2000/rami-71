// Effets sonores synthétisés (Web Audio) : aucun fichier à télécharger.
const KEY = 'rami71-sfx';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  return localStorage.getItem(KEY) !== 'off';
}
export function setSoundOn(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

function audio(): AudioContext | null {
  if (!soundOn()) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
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

export type Sfx = 'turn' | 'draw' | 'discard' | 'lay' | 'buy' | 'win' | 'roundEnd' | 'invalid';

export function play(s: Sfx, opts: { soft?: boolean } = {}) {
  const c = audio();
  if (!c) return;
  const v = opts.soft ? 0.5 : 1;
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
