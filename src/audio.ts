// All sounds are synthesised here with WebAudio. Nothing plays until the cook turns sound on.

let ctx: AudioContext | null = null;
let on = false;
let noiseBuf: AudioBuffer | null = null;
const last = new Map<string, number>();

export const soundOn = (): boolean => on;

export function setSound(value: boolean): void {
  on = value;
  if (on) {
    ctx ??= new AudioContext();
    void ctx.resume();
  } else if (ctx) {
    void ctx.suspend();
  }
}

function noise(a: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function env(a: AudioContext, peak: number, attack: number, decay: number, at = a.currentTime): GainNode {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  g.connect(a.destination);
  return g;
}

function tone(a: AudioContext, type: OscillatorType, f0: number, f1: number, peak: number, dur: number, delay = 0): void {
  const at = a.currentTime + delay;
  const o = a.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + dur);
  o.connect(env(a, peak, 0.005, dur, at));
  o.start(at);
  o.stop(at + dur + 0.05);
}

function hiss(a: AudioContext, filter: BiquadFilterType, freq: number, q: number, peak: number, dur: number, sweepTo?: number): void {
  const s = a.createBufferSource();
  s.buffer = noise(a);
  const f = a.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, a.currentTime);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, a.currentTime + dur);
  f.Q.value = q;
  s.connect(f);
  f.connect(env(a, peak, 0.01, dur));
  s.start(a.currentTime, Math.random() * 0.5);
  s.stop(a.currentTime + dur + 0.05);
}

export type Sfx =
  | 'thud' | 'roll' | 'cut' | 'plop' | 'crimp' | 'bubble' | 'burst' | 'chop' | 'drip'
  | 'ding' | 'sigh' | 'stir' | 'spoon' | 'grate' | 'whoosh' | 'click';

const gap: Partial<Record<Sfx, number>> = { crimp: 45, bubble: 70, grate: 110, roll: 160, stir: 200 };

export function sfx(name: Sfx): void {
  if (!on || !ctx) return;
  const a = ctx;
  const now = performance.now();
  if (now - (last.get(name) ?? 0) < (gap[name] ?? 40)) return;
  last.set(name, now);
  switch (name) {
    case 'thud': tone(a, 'sine', 110, 45, 0.35, 0.18); hiss(a, 'lowpass', 300, 1, 0.08, 0.1); break;
    case 'roll': hiss(a, 'lowpass', 380, 0.7, 0.12, 0.28); break;
    case 'cut': hiss(a, 'bandpass', 2600, 3, 0.15, 0.05); tone(a, 'triangle', 700, 500, 0.08, 0.08); break;
    case 'plop': tone(a, 'sine', 320, 110, 0.25, 0.13); break;
    case 'crimp': hiss(a, 'highpass', 3200, 1, 0.06, 0.025); break;
    case 'bubble': tone(a, 'sine', 380 + Math.random() * 300, 900 + Math.random() * 500, 0.05, 0.05); break;
    case 'burst': hiss(a, 'lowpass', 900, 1, 0.25, 0.35); tone(a, 'sine', 140, 60, 0.2, 0.25); break;
    case 'chop': hiss(a, 'bandpass', 1900, 2, 0.18, 0.05); tone(a, 'sine', 170, 70, 0.3, 0.09); break;
    case 'drip': tone(a, 'sine', 850, 1700, 0.14, 0.09); break;
    case 'ding': tone(a, 'sine', 880, 880, 0.12, 1.1); tone(a, 'sine', 1320, 1320, 0.07, 0.9, 0.08); break;
    case 'sigh': hiss(a, 'bandpass', 900, 1.5, 0.1, 0.8, 380); break;
    case 'stir': hiss(a, 'bandpass', 600, 1.2, 0.09, 0.3, 350); break;
    case 'spoon': tone(a, 'sine', 2100, 2050, 0.08, 0.35); tone(a, 'sine', 3150, 3100, 0.04, 0.25); break;
    case 'grate': hiss(a, 'bandpass', 3400, 4, 0.09, 0.07); break;
    case 'whoosh': hiss(a, 'bandpass', 500, 0.8, 0.08, 0.3, 1400); break;
    case 'click': tone(a, 'square', 1200, 900, 0.03, 0.03); break;
  }
}
