// Cloudhook — WebAudio synth: wind, watery plips, reel clicks, chimes.
// No audio files; every sound is a few oscillators and filtered noise.
// Created lazily on first user gesture so browsers never block it.

let ctx = null;
let master = null;
let windGain = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Looping filtered noise = the wind over the cloud sea.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  const src = ctx.createBufferSource();
  src.buffer = buf; src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = 'bandpass'; filt.frequency.value = 480; filt.Q.value = 0.6;
  windGain = ctx.createGain(); windGain.gain.value = 0.05;
  src.connect(filt).connect(windGain).connect(master);
  src.start();
}

export function setWind(level) {
  if (!ctx || !windGain) return;
  windGain.gain.setTargetAtTime(0.03 + Math.min(0.16, level * 0.05), ctx.currentTime, 0.4);
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}

function noiseBurst(dur, freq, vol = 0.2, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t);
}

export const sfx = {
  cast() { noiseBurst(0.35, 1800, 0.12); tone(620, 0.3, 'sine', 0.05, 240); },
  splash() { noiseBurst(0.28, 900, 0.22); tone(320, 0.18, 'sine', 0.1, 140); },
  nibble() { tone(880, 0.07, 'triangle', 0.1); },
  strike() { tone(1180, 0.12, 'square', 0.08, 700); noiseBurst(0.12, 2400, 0.14); },
  perfect() { [880, 1174, 1568].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, null, i * 0.07)); },
  reel() { tone(1500 + Math.random() * 500, 0.03, 'square', 0.025); },
  surge() { tone(180, 0.4, 'sawtooth', 0.07, 90); },
  snap() { noiseBurst(0.15, 3200, 0.3); tone(1400, 0.25, 'sawtooth', 0.1, 200); },
  land(rarity = 0) {
    const base = [523, 587, 659, 784, 880, 1046];
    const n = 3 + Math.min(3, rarity);
    for (let i = 0; i < n; i++) tone(base[i], 0.32, 'triangle', 0.18, null, i * 0.09);
    noiseBurst(0.4, 700, 0.16);
  },
  coin() { tone(1568, 0.1, 'square', 0.06); tone(2093, 0.18, 'square', 0.06, null, 0.07); },
  quest() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, null, i * 0.1)); },
  ui() { tone(740, 0.06, 'triangle', 0.08); },
  error() { tone(220, 0.18, 'square', 0.07, 170); },
};
