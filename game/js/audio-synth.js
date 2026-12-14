// audio-synth.js — every sound is synthesized with WebAudio:
// no files, no network, works offline. A soft lantern-chime scale
// for heroes, low thuds for the things in the dark.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

export const sfx = {
  select() { tone(660, 0.09, 'sine', 0.07); },
  move() { tone(330, 0.12, 'triangle', 0.06, 392); },
  hit() { tone(180, 0.16, 'square', 0.1, 90); tone(880, 0.1, 'sine', 0.08, null, 0.02); },
  crit() { tone(1180, 0.22, 'sine', 0.13, 1760); tone(590, 0.2, 'triangle', 0.1, null, 0.05); },
  miss() { tone(520, 0.18, 'sine', 0.06, 260); },
  heal() { tone(523, 0.18, 'sine', 0.09); tone(784, 0.24, 'sine', 0.09, null, 0.1); },
  fire() { tone(140, 0.35, 'sawtooth', 0.08, 60); tone(920, 0.2, 'triangle', 0.06, 1400, 0.03); },
  death() { tone(220, 0.4, 'triangle', 0.11, 55); },
  heroDown() { tone(392, 0.3, 'sine', 0.1); tone(311, 0.45, 'sine', 0.1, null, 0.22); },
  turn() { tone(440, 0.12, 'sine', 0.07); tone(587, 0.16, 'sine', 0.07, null, 0.1); },
  enemyTurn() { tone(196, 0.25, 'triangle', 0.09, 147); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.09, null, i * 0.16)); },
  flare() { tone(740, 0.2, 'sine', 0.09, 1480); },
};
