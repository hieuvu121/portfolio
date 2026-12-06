// Sound Lab (dev tool): preview every typing sound, type with it, and pick one.
import { KEY_SOUNDS, getKeySound, setKeySound, type KeySound } from './sound';
import { must } from './html';
import './sound-lab.css';

const DESCRIPTIONS: Record<KeySound, string> = {
  thock: 'Trầm, êm. Switch linear có lót foam.',
  clicky: 'Lách cách, giòn. Switch blue.',
  typewriter: 'Máy đánh chữ, có tiếng kim loại ngân.',
  laptop: 'Gõ nhẹ, ngắn. Bàn phím laptop.',
  creamy: 'Rất trầm, “pop” mượt. Bàn phím custom.',
  tactile: 'Có khấc rồi chạm đáy. Switch brown.',
};

const ctx = new AudioContext();
const buffers = new Map<KeySound, AudioBuffer>();
let selected: KeySound = getKeySound();

async function load(name: KeySound): Promise<void> {
  const res = await fetch(`${import.meta.env.BASE_URL}sounds/keys/${name}.wav`);
  buffers.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
}

function play(name: KeySound): void {
  const buf = buffers.get(name);
  if (!buf) return;
  if (ctx.state === 'suspended') void ctx.resume();
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buf;
  src.playbackRate.value = 0.94 + Math.random() * 0.12; // same variation as the app
  gain.gain.value = Number(must<HTMLInputElement>('#volume').value);
  src.connect(gain).connect(ctx.destination);
  src.start();
}

const cards = must('#cards');
cards.innerHTML = KEY_SOUNDS.map((k) => `
  <article class="card" data-key="${k}" tabindex="0">
    <div class="card-top"><h3>${k}</h3><span class="badge">đang dùng</span></div>
    <p>${DESCRIPTIONS[k]}</p>
    <div class="card-actions">
      <button type="button" data-play="${k}">▶ Nghe</button>
      <button type="button" data-use="${k}" class="primary">Dùng trong app</button>
    </div>
  </article>`).join('');

function render(): void {
  cards.querySelectorAll<HTMLElement>('.card').forEach((c) => {
    c.classList.toggle('sel', c.dataset.key === selected);
    c.classList.toggle('active', c.dataset.key === getKeySound());
  });
  must('#current-name').textContent = selected;
  must('#in-app').textContent = getKeySound();
  must('#snippet').textContent = `keySound: '${getKeySound()}'`;
}

cards.addEventListener('click', (e) => {
  const t = e.target as Element;
  const use = t.closest<HTMLElement>('[data-use]');
  const card = t.closest<HTMLElement>('.card');
  if (!card?.dataset.key) return;
  selected = card.dataset.key as KeySound;
  if (use) {
    setKeySound(selected);
    must('#status').textContent = `Đã chọn “${selected}” cho portfolio (trong trình duyệt này).`;
  }
  play(selected);
  render();
});

// Every key typed in the pad plays the selected sound, like the Terminal does.
must<HTMLTextAreaElement>('#pad').addEventListener('keydown', (e) => {
  if (e.key.length === 1 || ['Backspace', 'Enter', 'Tab', 'Delete'].includes(e.key)) play(selected);
});

render();
Promise.all(KEY_SOUNDS.map(load)).catch((err: unknown) => {
  must('#status').textContent = 'Không tải được file âm thanh — kiểm tra public/sounds/keys/.';
  console.error(err);
});
