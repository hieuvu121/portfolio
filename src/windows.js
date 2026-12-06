// macOS-style windows on each screen: open from the dock, stack, drag by the title
// bar, resize from any edge or corner, and close / minimise / zoom with the traffic
// lights. The dock magnifies under the pointer and minimising "genies" into it.
import { playSound } from './sound.js';
import { PROFILE, CONTACT } from './content.js';
import { esc } from './html.js';

const APP_NAMES = { showcase: 'Showcase', notes: 'Notes', contacts: 'Contacts' };
const MENUBAR_H = 26;
const MIN_W = 300;
const MIN_H = 200;
const DOCK_RANGE = 150;   // how far (screen px) the magnification reaches either side
const DOCK_GROW = 0.6;    // the icon under the pointer grows by this much
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Where the Contacts window first appears on each screen.
const CONTACTS_RECT = {
  'scr-monitor': { left: 800, top: 40, width: 400, height: 600 },
  'scr-laptop': { left: 620, top: 36, width: 360, height: 560 },
};

export function initWindows() {
  document.querySelectorAll('.mac').forEach(setupScreen);
}

function setupScreen(screen) {
  const dock = screen.querySelector('.dock');
  const rect = CONTACTS_RECT[screen.id];
  if (rect && dock.querySelector('[data-app="contacts"]')) dock.before(buildContacts(rect));

  const title = screen.querySelector('.mb-l b');
  const wins = [...screen.querySelectorAll('.mwin[data-app]')];
  const dockItem = (win) => dock.querySelector(`[data-app="${win.dataset.app}"]`);
  // The screen is drawn scaled (3D, or the flat zoomed view), so pointer movement
  // in page pixels has to be converted back into the screen's own CSS pixels.
  const scale = () => screen.getBoundingClientRect().width / screen.offsetWidth || 1;
  let z = 1;

  function focus(win) {
    win.style.zIndex = ++z;
    wins.forEach((w) => w.classList.toggle('front', w === win));
    title.textContent = APP_NAMES[win.dataset.app] ?? win.dataset.app;
  }
  function focusTopmost() {
    const top = wins.filter((w) => !w.hidden).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];
    if (top) focus(top);
    else {
      wins.forEach((w) => w.classList.remove('front'));
      title.textContent = 'Finder';
    }
  }

  // Shrink into / grow out of the window's dock icon: narrows first, then drops.
  function genie(win, out, done) {
    const icon = dockItem(win);
    win.getAnimations().forEach((a) => a.cancel());
    if (!icon || reduceMotion) { done?.(); return; }
    const k = scale();
    const sr = screen.getBoundingClientRect();
    const ir = icon.getBoundingClientRect();
    const ox = (ir.left + ir.width / 2 - sr.left) / k - win.offsetLeft;
    const oy = (ir.top + ir.height / 2 - sr.top) / k - win.offsetTop;
    const frames = [
      { transform: 'none', opacity: 1 },
      { transform: 'scale(.5, .88)', opacity: 0.92, offset: 0.45 },
      { transform: 'scale(.03, .02)', opacity: 0 },
    ];
    const anim = win.animate(out ? frames : frames.reverse(), {
      duration: out ? 420 : 380,
      easing: out ? 'cubic-bezier(.55, 0, .75, .9)' : 'cubic-bezier(.2, .7, .3, 1)',
    });
    win.style.transformOrigin = `${ox}px ${oy}px`;
    anim.onfinish = () => { win.style.transformOrigin = ''; done?.(); };
  }

  function open(win, fromDock) {
    if (win.hidden) {
      win.hidden = false;
      if (fromDock) genie(win, false);
      else {
        win.classList.remove('opening');
        void win.offsetWidth; // restart the animation
        win.classList.add('opening');
      }
    }
    dockItem(win)?.classList.add('on');
    focus(win);
  }
  function close(win) {
    win.hidden = true;
    dockItem(win)?.classList.remove('on');
    focusTopmost();
  }
  function minimise(win) {
    // Stays "running": the dock dot remains.
    genie(win, true, () => {
      win.hidden = true;
      focusTopmost();
    });
  }
  function toggleZoom(win) {
    const s = win.style;
    win.classList.add('animating');
    setTimeout(() => win.classList.remove('animating'), 260);
    if (win.dataset.restore) {
      Object.assign(s, JSON.parse(win.dataset.restore));
      delete win.dataset.restore;
      return;
    }
    win.dataset.restore = JSON.stringify({ left: s.left, top: s.top, width: s.width, height: s.height });
    const gap = 8;
    Object.assign(s, {
      left: `${gap}px`,
      top: `${MENUBAR_H + gap}px`,
      width: `${screen.offsetWidth - gap * 2}px`,
      height: `${dock.offsetTop - MENUBAR_H - gap * 3}px`,
    });
  }

  // Follow the pointer until it is released; onMove gets the movement in screen px.
  function track(target, e, onMove, onEnd) {
    e.preventDefault();
    const k = scale();
    const startX = e.clientX;
    const startY = e.clientY;
    target.setPointerCapture(e.pointerId);
    const move = (ev) => onMove((ev.clientX - startX) / k, (ev.clientY - startY) / k);
    const end = () => {
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', end);
      target.removeEventListener('pointercancel', end);
      onEnd?.();
    };
    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', end);
    target.addEventListener('pointercancel', end);
  }

  for (const win of wins) {
    win.addEventListener('pointerdown', () => focus(win));

    const [red, yellow, green] = win.querySelectorAll('.lights i');
    const light = (el, fn) => el?.addEventListener('click', (e) => {
      e.stopPropagation();
      playSound('tick');
      fn(win);
    });
    light(red, close);
    light(yellow, minimise);
    light(green, toggleZoom);

    // Move: drag the title bar.
    const bar = win.querySelector('.mbar');
    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.lights, .arrows, a, button, input')) return;
      const left = win.offsetLeft;
      const top = win.offsetTop;
      win.classList.add('dragging');
      delete win.dataset.restore;
      track(bar, e, (dx, dy) => {
        // Keep part of the title bar on screen so it can always be grabbed again.
        const x = Math.min(screen.offsetWidth - 80, Math.max(80 - win.offsetWidth, left + dx));
        const y = Math.min(screen.offsetHeight - 40, Math.max(MENUBAR_H, top + dy));
        win.style.left = `${Math.round(x)}px`;
        win.style.top = `${Math.round(y)}px`;
      }, () => win.classList.remove('dragging'));
    });

    // Resize: drag any edge or corner.
    for (const dir of ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw']) {
      const grip = document.createElement('div');
      grip.className = `rz rz-${dir}`;
      win.append(grip);
      grip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.stopPropagation();
        focus(win);
        const r0 = { l: win.offsetLeft, t: win.offsetTop, w: win.offsetWidth, h: win.offsetHeight };
        const maxW = screen.offsetWidth;
        const maxH = screen.offsetHeight;
        win.classList.add('resizing');
        delete win.dataset.restore;
        track(grip, e, (dx, dy) => {
          let { l, t, w, h } = r0;
          if (dir.includes('e')) w = Math.max(MIN_W, Math.min(r0.w + dx, maxW - r0.l));
          if (dir.includes('s')) h = Math.max(MIN_H, Math.min(r0.h + dy, maxH - r0.t));
          if (dir.includes('w')) {
            l = Math.min(Math.max(0, r0.l + dx), r0.l + r0.w - MIN_W);
            w = r0.w + r0.l - l;
          }
          if (dir.includes('n')) {
            t = Math.min(Math.max(MENUBAR_H, r0.t + dy), r0.t + r0.h - MIN_H);
            h = r0.h + r0.t - t;
          }
          Object.assign(win.style, { left: `${Math.round(l)}px`, top: `${Math.round(t)}px`, width: `${Math.round(w)}px`, height: `${Math.round(h)}px` });
        }, () => win.classList.remove('resizing'));
      });
    }
  }

  dock.querySelectorAll('[data-app]').forEach((icon) => {
    const win = wins.find((w) => w.dataset.app === icon.dataset.app);
    if (!win) return;
    icon.addEventListener('click', (e) => {
      e.stopPropagation();
      playSound('click');
      icon.classList.remove('bounce');
      void icon.offsetWidth;
      icon.classList.add('bounce');
      open(win, true);
    });
  });

  // Dock magnification, measured from where the icons sit at rest so it doesn't wobble.
  const icons = [...dock.querySelectorAll('i')];
  if (!reduceMotion) {
    dock.addEventListener('pointermove', (e) => {
      const k = scale();
      dock.classList.add('magnify');
      icons.forEach((ic) => ic.style.setProperty('--s', 1));
      const centres = icons.map((ic) => { const r = ic.getBoundingClientRect(); return r.left + r.width / 2; });
      icons.forEach((ic, i) => {
        const t = Math.max(0, 1 - Math.abs(e.clientX - centres[i]) / k / DOCK_RANGE);
        ic.style.setProperty('--s', (1 + DOCK_GROW * (0.5 - 0.5 * Math.cos(Math.PI * t))).toFixed(3));
      });
    });
    dock.addEventListener('pointerleave', () => {
      dock.classList.remove('magnify');
      icons.forEach((ic) => ic.style.removeProperty('--s'));
    });
  }

  focusTopmost();
}

/* ------------------------------------------------------------------ Contacts */

const handle = (url) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const ICONS = {
  mail: '<path d="M3 6.5h18v11H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 7l8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  phone: '<path d="M7 3.5l3 4-2 2.2a11 11 0 0 0 6.3 6.3l2.2-2 4 3-1.6 3.2C11.5 20.5 3.5 12.5 3.8 5.1z" fill="currentColor"/>',
  linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10.5v6M8 7.6v.1M11.5 16.5v-6m0 2.6c0-1.6 1-2.7 2.4-2.7s2.1 1 2.1 2.7v3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  github: '<path d="M12 3.2a8.8 8.8 0 0 0-2.8 17.2c.4.1.6-.2.6-.4v-1.6c-2.4.5-2.9-1-2.9-1-.4-1-1-1.3-1-1.3-.8-.5.1-.5.1-.5.9.1 1.3.9 1.3.9.8 1.3 2 1 2.5.7.1-.6.3-1 .6-1.2-1.9-.2-4-1-4-4.3 0-1 .3-1.7.9-2.3-.1-.2-.4-1.1.1-2.3 0 0 .7-.2 2.4.9a8.3 8.3 0 0 1 4.4 0c1.7-1.1 2.4-.9 2.4-.9.5 1.2.2 2.1.1 2.3.6.6.9 1.4.9 2.3 0 3.4-2.1 4.1-4 4.3.3.3.6.8.6 1.6v2.4c0 .2.2.5.6.4A8.8 8.8 0 0 0 12 3.2z" fill="currentColor"/>',
  cv: '<path d="M6.5 3.5h7l4 4v13h-11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v6.5m-2.8-2.8L12 16.5l2.8-2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

function buildContacts(rect) {
  const c = CONTACT;
  const initials = PROFILE.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const actions = [
    c.email && { label: 'mail', icon: 'mail', href: `mailto:${c.email}` },
    c.phone && { label: 'call', icon: 'phone', href: `tel:${c.phone.replace(/\s/g, '')}` },
    c.linkedin && { label: 'LinkedIn', icon: 'linkedin', href: c.linkedin, ext: true },
    c.github && { label: 'GitHub', icon: 'github', href: c.github, ext: true },
    c.cv && { label: 'CV', icon: 'cv', href: c.cv, download: true },
  ].filter(Boolean);

  const rows = [
    c.email && { label: 'email', value: c.email, copy: c.email },
    c.phone && { label: 'phone', value: c.phone, copy: c.phone },
    c.linkedin && { label: 'linkedin', value: handle(c.linkedin), href: c.linkedin },
    c.github && { label: 'github', value: handle(c.github), href: c.github },
    c.location && { label: 'location', value: c.location, plain: true },
    c.status && { label: 'status', value: c.status, plain: true, status: true },
  ].filter(Boolean);

  const win = document.createElement('div');
  win.className = 'mwin cwin';
  win.dataset.app = 'contacts';
  win.hidden = true;
  Object.assign(win.style, Object.fromEntries(Object.entries(rect).map(([k, v]) => [k, `${v}px`])));
  win.innerHTML = `
    <div class="mbar"><span class="lights" aria-hidden="true"><i></i><i></i><i></i></span><span class="wtitle">Contacts</span></div>
    <div class="ccard">
      <div class="cavatar">${PROFILE.photo ? `<img src="${esc(PROFILE.photo)}" alt="">` : esc(initials)}</div>
      <h2 class="cname">${esc(PROFILE.name)}</h2>
      <p class="crole">${esc(PROFILE.title)}</p>
      ${actions.length ? `<div class="cactions">${actions.map((a) => `
        <a href="${esc(a.href)}"${a.ext ? ' target="_blank" rel="noopener"' : ''}${a.download ? ' download' : ''}>
          <span>${icon(a.icon)}</span>${esc(a.label)}
        </a>`).join('')}</div>` : ''}
      ${rows.length ? `<dl class="crows">${rows.map((r) => `
        <div class="crow">
          <dt>${esc(r.label)}</dt>
          <dd${r.status ? ' class="cstatus"' : ''}>${r.href
            ? `<a href="${esc(r.href)}" target="_blank" rel="noopener">${esc(r.value)}</a>`
            : `<span${r.plain ? '' : ' class="cval"'}>${esc(r.value)}</span>`}</dd>
          ${r.copy ? `<button type="button" class="ccopy" data-copy="${esc(r.copy)}">Copy</button>` : ''}
        </div>`).join('')}</dl>` : ''}
    </div>`;

  win.querySelectorAll('.cactions a, .crow a').forEach((a) => a.addEventListener('click', () => playSound('click')));
  win.querySelectorAll('.ccopy').forEach((btn) => btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    playSound('click');
    await copyText(btn.dataset.copy);
    btn.textContent = 'Copied ✓';
    btn.classList.add('done');
    setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1600);
  }));
  return win;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement('textarea');
    t.value = text;
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t);
    t.select();
    document.execCommand('copy');
    t.remove();
  }
}
