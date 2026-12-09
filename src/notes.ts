// The laptop's Notes window types NOTES.hello the first time the laptop is opened,
// with key sounds and the 3D laptop keys pressing along. Pauses when you leave.
import { playSound } from './sound';
import { NOTES } from './content';
import './events';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initNotes() {
  const doc = document.querySelector<HTMLElement>('#scr-laptop .doc');
  const caret = doc?.querySelector('.caret');
  const text = (NOTES.hello || '').trim();
  if (!doc || !caret || !text) return;
  const page: HTMLElement = doc;

  const out = document.createElement('span');
  out.className = 'typed';
  caret.before(out);

  let i = 0;
  let active = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  if (reduceMotion) {
    out.textContent = text;
    return;
  }

  function step() {
    if (!active || i >= text.length) return;
    const ch = text[i++];
    out.textContent += ch;
    if (ch.trim()) {
      playSound('key', 0.45);
      window.dispatchEvent(new Event('laptop-key'));
    }
    page.scrollTop = page.scrollHeight;
    // Human-ish rhythm: quick letters, short pause after words, longer after sentences.
    const delay = /[.!?]/.test(ch) ? 380 : /[,;:]/.test(ch) ? 200 : ch === '\n' ? 320 : ch === ' ' ? 70 : 38 + Math.random() * 45;
    timer = setTimeout(step, delay);
  }

  window.addEventListener('screenchange', (e) => {
    if (e.detail.name !== 'Screen_Laptop') return;
    clearTimeout(timer);
    active = e.detail.zoomed;
    if (active) timer = setTimeout(step, 450);
  });
}
