// Small UI sound effects played through Web Audio for low latency.
// Files live in public/sounds/. Browsers only allow audio after a user gesture,
// so the audio context is created lazily on the first click / key press.

const FILES = {
  click: 'sounds/click.wav', // selecting a screen, links, buttons
  tick: 'sounds/tick.wav',   // smaller UI elements (dock icons, window buttons)
  key: 'sounds/key.wav',     // keyboard typing
  bounce: 'sounds/bounce.wav',
} as const;
export type SoundName = keyof typeof FILES;

const VOLUME = 0.55;
const MUTE_KEY = 'portfolio-muted';

let ctx: AudioContext | null = null;
let gain: GainNode | null = null;
const buffers: Partial<Record<SoundName, AudioBuffer>> = {};
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch { /* storage blocked */ }

// Download the files straight away (no audio context needed for that), decode later.
const raw = Object.fromEntries(
  (Object.entries(FILES) as [SoundName, string][]).map(([name, file]) => [
    name,
    fetch(`${import.meta.env.BASE_URL}${file}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .catch((err: unknown): ArrayBuffer | null => { console.warn(`Couldn't load sound "${file}"`, err); return null; }),
  ]),
) as Record<SoundName, Promise<ArrayBuffer | null>>;

type AudioContextCtor = typeof AudioContext;

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const AC: AudioContextCtor | undefined = window.AudioContext
    ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
  if (!AC) return null;
  const c = new AC();
  ctx = c;
  gain = c.createGain();
  gain.gain.value = VOLUME;
  gain.connect(c.destination);
  for (const [name, pending] of Object.entries(raw) as [SoundName, Promise<ArrayBuffer | null>][]) {
    pending
      .then((data) => (data ? c.decodeAudioData(data) : null))
      .then((buf) => { if (buf) buffers[name] = buf; })
      .catch((err: unknown) => console.warn(`Couldn't decode sound "${name}"`, err));
  }
  return c;
}

export function playSound(name: SoundName = 'click', volume = 1): void {
  if (muted) return;
  const c = ensureContext();
  const buf = buffers[name];
  if (!c || !gain || !buf) return;
  if (c.state === 'suspended') void c.resume();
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

export const isMuted = (): boolean => muted;
export function setMuted(value: boolean): void {
  muted = value;
  try { localStorage.setItem(MUTE_KEY, value ? '1' : '0'); } catch { /* storage blocked */ }
}

// Warm up on the first gesture so the very first real click already has its sound loaded.
(['pointerdown', 'keydown'] as const).forEach((type) => {
  window.addEventListener(type, () => { ensureContext(); }, { once: true, capture: true });
});
