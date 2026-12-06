// Small UI sound effects (mouse clicks) played through Web Audio for low latency.
// Files live in public/sounds/. Browsers only allow audio after a user gesture,
// so the audio context is created lazily on the first click / key press.

const FILES = {
  click: 'sounds/click.wav', // selecting a screen, links, buttons
  tick: 'sounds/tick.wav',   // smaller UI elements (dock icons, window buttons)
  key: 'sounds/key.wav',     // keyboard typing
  bounce: 'sounds/bounce.wav',
};
const VOLUME = 0.55;

let ctx = null;
let gain = null;
const buffers = {};
const MUTE_KEY = 'portfolio-muted';
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage blocked */ }

// Download the files straight away (no audio context needed for that), decode later.
const raw = Object.fromEntries(Object.entries(FILES).map(([name, file]) => [
  name,
  fetch(`${import.meta.env.BASE_URL}${file}`)
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .catch((err) => { console.warn(`Couldn't load sound "${file}"`, err); return null; }),
]));

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  gain = ctx.createGain();
  gain.gain.value = VOLUME;
  gain.connect(ctx.destination);
  for (const [name, pending] of Object.entries(raw)) {
    pending
      .then((data) => data && ctx.decodeAudioData(data))
      .then((buf) => { if (buf) buffers[name] = buf; })
      .catch((err) => console.warn(`Couldn't decode sound "${name}"`, err));
  }
  return ctx;
}

export function playSound(name = 'click', volume = 1) {
  if (muted) return;
  const c = ensureContext();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  const buf = buffers[name];
  if (!buf) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = 0.94 + Math.random() * 0.12; // slight variation, less robotic
  if (volume === 1) src.connect(gain);
  else {
    const g = c.createGain();
    g.gain.value = volume;
    src.connect(g).connect(gain);
  }
  src.start();
}

export const isMuted = () => muted;
export function setMuted(value) {
  muted = value;
  try { localStorage.setItem(MUTE_KEY, value ? '1' : '0'); } catch { /* storage blocked */ }
}

// Warm up on the first gesture so the very first real click already has its sound loaded.
['pointerdown', 'keydown'].forEach((type) => {
  window.addEventListener(type, ensureContext, { once: true, capture: true });
});
