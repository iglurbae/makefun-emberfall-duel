// audio.js — every sound is synthesised with WebAudio: card slides, flips,
// suit-power chimes, bid bells and the win/loss flourishes. No audio files.

let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!context) {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (Ctor) context = new Ctor();
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'sine', gain = 0.12, slideTo = null) {
  const ctx = audio();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const at = ctx.currentTime + start;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + length);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + length + 0.05);
}

function noise(start, length, gain = 0.05, filterFreq = 1800) {
  const ctx = audio();
  if (!ctx || muted) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(ctx.destination);
  source.start(ctx.currentTime + start);
}

export const sounds = {
  deal() { noise(0, 0.12, 0.04, 2400); noise(0.09, 0.12, 0.035, 2000); },
  slide() { noise(0, 0.16, 0.05, 1400); },
  flip() { noise(0, 0.08, 0.06, 3200); tone(660, 0.02, 0.08, 'triangle', 0.05); },
  select() { tone(520, 0, 0.06, 'triangle', 0.05); },
  bid() { tone(880, 0, 0.22, 'sine', 0.1); tone(1320, 0.05, 0.3, 'sine', 0.06); },
  trickWin() { tone(523, 0, 0.14, 'triangle', 0.1); tone(784, 0.09, 0.2, 'triangle', 0.1); },
  trickLose() { tone(392, 0, 0.16, 'triangle', 0.08); tone(311, 0.1, 0.24, 'triangle', 0.08); },
  power(suit) {
    const base = { ember: 196, tide: 587, thorn: 440, star: 1046 }[suit] ?? 523;
    tone(base, 0, 0.3, suit === 'ember' ? 'sawtooth' : 'sine', 0.07, base * 1.5);
    tone(base * 2, 0.06, 0.25, 'sine', 0.05);
  },
  stoke() { noise(0, 0.35, 0.08, 700); tone(147, 0, 0.35, 'sawtooth', 0.06, 294); },
  hurt() { tone(220, 0, 0.25, 'sawtooth', 0.08, 110); },
  exactBid() { [659, 880, 1175].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.09)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.13, 0.5, 'triangle', 0.11)); },
  loss() { [440, 349, 293, 220].forEach((f, i) => tone(f, i * 0.18, 0.55, 'triangle', 0.1)); },
  surge() { tone(1180, 0, 0.16, 'square', 0.045, 1760); tone(1760, 0.07, 0.14, 'triangle', 0.06); },
  echo() { tone(740, 0, 0.2, 'sine', 0.09); tone(740, 0.16, 0.26, 'sine', 0.06); tone(1108, 0.32, 0.3, 'sine', 0.05); },
  shield() { tone(196, 0, 0.3, 'triangle', 0.12, 147); noise(0, 0.1, 0.05, 900); tone(587, 0.04, 0.22, 'sine', 0.05); },
  crown() { tone(392, 0, 0.24, 'triangle', 0.1); tone(523, 0.08, 0.3, 'triangle', 0.1); tone(784, 0.16, 0.4, 'triangle', 0.09); },
  relic() { [659, 831, 988, 1318].forEach((f, i) => tone(f, i * 0.11, 0.45, 'sine', 0.09)); noise(0.1, 0.3, 0.02, 4200); },
  draft() { tone(494, 0, 0.3, 'sine', 0.07); tone(740, 0.12, 0.4, 'sine', 0.07); },
};
