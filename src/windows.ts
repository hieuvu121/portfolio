// macOS-style windows on each screen: open from the dock, stack, drag by the title
// bar, resize from any edge or corner, and close / minimise / zoom with the traffic
// lights. The dock magnifies under the pointer and minimising "genies" into it.
import { playSound } from './sound';
import { buildContacts } from './apps/contacts';
import { buildFinder, buildEditor } from './apps/finder';
import { buildTerminal } from './apps/terminal';
import { buildActivity } from './apps/activity';
import { editorDockIcon, finderDockIcon, terminalDockIcon, activityDockIcon, photosDockIcon, musicDockIcon } from './icons';
import { buildPhotos } from './apps/photos';
import { buildMusic } from './apps/music';
import type { Rect } from './apps/window';
import './events';

const MENUBAR_H = 26;
const MIN_W = 300;
const MIN_H = 200;
const DOCK_RANGE = 150;   // how far (screen px) the magnification reaches either side
const DOCK_GROW = 0.6;    // the icon under the pointer grows by this much
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface AppSpec {
  /** Name shown in the menu bar while the app is in front. */
  name: string;
  /** Builds the window; omitted for windows written directly in index.html. */
  build?: (rect: Rect) => HTMLElement;
  /** Where the window first appears, per screen (id of the .mac element). */
  rects?: Partial<Record<string, Rect>>;
  /** Dock icon (SVG). Pinned apps have an empty <i data-app> in index.html that gets
   *  this icon; other apps show it only while they are open. */
  icon?: string;
}

const APPS: Record<string, AppSpec> = {
  notes: { name: 'Notes' },
  finder: {
    name: 'Finder',
    build: buildFinder,
    icon: finderDockIcon,
    rects: { 'scr-monitor': { left: 130, top: 64, width: 780, height: 470 } },
  },
  terminal: {
    name: 'Terminal',
    build: buildTerminal,
    icon: terminalDockIcon,
    rects: { 'scr-monitor': { left: 200, top: 96, width: 720, height: 450 } },
  },
  activity: {
    name: 'Activity Monitor',
    build: buildActivity,
    icon: activityDockIcon,
    rects: { 'scr-monitor': { left: 110, top: 44, width: 900, height: 590 } },
  },
  photos: {
    name: 'Photos',
    build: buildPhotos,
    icon: photosDockIcon,
    rects: { 'scr-laptop': { left: 130, top: 52, width: 700, height: 500 } },
  },
  music: {
    name: 'Music',
    build: buildMusic,
    icon: musicDockIcon,
    rects: { 'scr-laptop': { left: 96, top: 40, width: 820, height: 530 } },
  },
  editor: {
    name: 'TextEdit',
    build: buildEditor,
    rects: { 'scr-monitor': { left: 300, top: 52, width: 660, height: 560 } },
    icon: editorDockIcon,
  },
  contacts: {
    name: 'Contacts',
    build: buildContacts,
    rects: {
      'scr-monitor': { left: 800, top: 40, width: 400, height: 600 },
      'scr-laptop': { left: 620, top: 36, width: 360, height: 560 },
    },
  },
};

export function initWindows(): void {
  document.querySelectorAll<HTMLElement>('.mac').forEach(setupScreen);
}

/** Phone view: the screen is resized to the phone, so every window is moved inside it
 *  (on a tall screen they fill it, like apps on a phone). fit=false puts back the
 *  desktop sizes. Call it again after the screen changes size. */
export function fitWindows(screen: HTMLElement, fit: boolean): void {
  const dock = screen.querySelector<HTMLElement>('.dock');
  screen.querySelectorAll<HTMLElement>('.mwin[data-app]').forEach((win) => {
    const s = win.style;
    if (win.dataset.desk) {
      Object.assign(s, JSON.parse(win.dataset.desk) as Partial<CSSStyleDeclaration>);
      delete win.dataset.desk;
    }
    if (!fit) return;
    win.dataset.desk = JSON.stringify({ left: s.left, top: s.top, width: s.width, height: s.height });
    delete win.dataset.restore; // a desktop "zoomed" size means nothing here
    const gap = 8;
    const W = screen.offsetWidth;
    const top = MENUBAR_H + gap;
    const bottom = (dock?.offsetTop ?? screen.offsetHeight) - gap;
    const maxW = W - gap * 2;
    const maxH = bottom - top;
    const tall = screen.offsetHeight > W;
    const w = tall ? maxW : Math.min(parseFloat(s.width) || maxW, maxW);
    const h = tall ? maxH : Math.min(parseFloat(s.height) || maxH, maxH);
    const l = tall ? gap : Math.min(Math.max(gap, parseFloat(s.left) || 0), W - gap - w);
    const t = tall ? top : Math.min(Math.max(top, parseFloat(s.top) || 0), bottom - h);
    Object.assign(s, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
  });
}

function setupScreen(screen: HTMLElement): void {
  const dock = screen.querySelector<HTMLElement>('.dock');
  const title = screen.querySelector<HTMLElement>('.mb-l b');
  if (!dock || !title) return;
  const dockEl: HTMLElement = dock;
  const titleEl: HTMLElement = title;

  // Build the windows of every app that lives on this screen.
  for (const spec of Object.values(APPS)) {
    const rect = spec.rects?.[screen.id];
    if (spec.build && rect) dockEl.before(spec.build(rect));
  }

  const wins = [...screen.querySelectorAll<HTMLElement>('.mwin[data-app]')];
  const dockItem = (win: HTMLElement): HTMLElement | null =>
    dockEl.querySelector<HTMLElement>(`[data-app="${win.dataset.app}"]`);
  // The screen is drawn scaled (3D, or the flat zoomed view), so pointer movement
  // in page pixels has to be converted back into the screen's own CSS pixels.
  const scale = (): number => screen.getBoundingClientRect().width / screen.offsetWidth || 1;
  let z = 1;

  function focus(win: HTMLElement): void {
    win.style.zIndex = String(++z);
    wins.forEach((w) => w.classList.toggle('front', w === win));
    const app = win.dataset.app ?? '';
    titleEl.textContent = APPS[app]?.name ?? app;
    win.dispatchEvent(new Event('winfocus'));
  }
  function focusTopmost(): void {
    const top = wins.filter((w) => !w.hidden).sort((a, b) => Number(b.style.zIndex) - Number(a.style.zIndex))[0];
    if (top) focus(top);
    else {
      wins.forEach((w) => w.classList.remove('front'));
      titleEl.textContent = 'Finder';
    }
  }

  // Shrink into / grow out of the window's dock icon: narrows first, then drops.
  function genie(win: HTMLElement, out: boolean, done?: () => void): void {
    const icon = dockItem(win);
    win.getAnimations().forEach((a) => a.cancel());
    if (!icon || reduceMotion) { done?.(); return; }
    const k = scale();
    const sr = screen.getBoundingClientRect();
    const ir = icon.getBoundingClientRect();
    const ox = (ir.left + ir.width / 2 - sr.left) / k - win.offsetLeft;
    const oy = (ir.top + ir.height / 2 - sr.top) / k - win.offsetTop;
    const frames: Keyframe[] = [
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

  // Apps that are not pinned get a dock icon while they are open.
  function ensureDockIcon(win: HTMLElement): void {
    const spec = APPS[win.dataset.app ?? ''];
    if (dockItem(win) || !spec?.icon) return;
    const icon = document.createElement('i');
    icon.className = 'dyn svgicon';
    icon.dataset.app = win.dataset.app;
    icon.title = spec.name;
    icon.innerHTML = spec.icon;
    dockEl.append(icon);
    wireIcon(icon);
  }

  function open(win: HTMLElement, fromDock: boolean): void {
    ensureDockIcon(win);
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
  function close(win: HTMLElement): void {
    win.hidden = true;
    win.dispatchEvent(new Event('winclose'));
    const icon = dockItem(win);
    if (icon?.classList.contains('dyn')) icon.remove();
    else icon?.classList.remove('on');
    focusTopmost();
  }
  function minimise(win: HTMLElement): void {
    // Stays "running": the dock dot remains.
    genie(win, true, () => {
      win.hidden = true;
      focusTopmost();
    });
  }
  function toggleZoom(win: HTMLElement): void {
    const s = win.style;
    win.classList.add('animating');
    setTimeout(() => win.classList.remove('animating'), 260);
    if (win.dataset.restore) {
      Object.assign(s, JSON.parse(win.dataset.restore) as Partial<CSSStyleDeclaration>);
      delete win.dataset.restore;
      return;
    }
    win.dataset.restore = JSON.stringify({ left: s.left, top: s.top, width: s.width, height: s.height });
    const gap = 8;
    s.left = `${gap}px`;
    s.top = `${MENUBAR_H + gap}px`;
    s.width = `${screen.offsetWidth - gap * 2}px`;
    s.height = `${dockEl.offsetTop - MENUBAR_H - gap * 3}px`;
  }

  // Follow the pointer until it is released; onMove gets the movement in screen px.
  function track(target: HTMLElement, e: PointerEvent, onMove: (dx: number, dy: number) => void, onEnd?: () => void): void {
    e.preventDefault();
    const k = scale();
    const startX = e.clientX;
    const startY = e.clientY;
    target.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent): void => onMove((ev.clientX - startX) / k, (ev.clientY - startY) / k);
    const end = (): void => {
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

    const [red, yellow, green] = win.querySelectorAll<HTMLElement>('.lights i');
    const light = (el: HTMLElement | undefined, fn: (w: HTMLElement) => void): void => {
      el?.addEventListener('click', (e) => {
        e.stopPropagation();
        playSound('tick');
        fn(win);
      });
    };
    light(red, close);
    light(yellow, minimise);
    light(green, toggleZoom);

    // Move: drag the title bar.
    const bar = win.querySelector<HTMLElement>('.mbar');
    bar?.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || (e.target as Element).closest('.lights, .arrows, .tb, a, button, input')) return;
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
          win.style.left = `${Math.round(l)}px`;
          win.style.top = `${Math.round(t)}px`;
          win.style.width = `${Math.round(w)}px`;
          win.style.height = `${Math.round(h)}px`;
        }, () => win.classList.remove('resizing'));
      });
    }
  }

  function wireIcon(icon: HTMLElement): void {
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
  }
  dockEl.querySelectorAll<HTMLElement>('[data-app]').forEach((icon) => {
    const spec = APPS[icon.dataset.app ?? ''];
    if (spec?.icon && !icon.innerHTML.trim()) {
      icon.innerHTML = spec.icon;
      icon.classList.add('svgicon');
    }
    wireIcon(icon);
  });
  wins.filter((w) => !w.hidden).forEach((w) => {
    ensureDockIcon(w);
    dockItem(w)?.classList.add('on');
  });

  // Other modules ask for an app with the "open-app" event (e.g. a link in a file).
  window.addEventListener('open-app', (e) => {
    if (e.detail.screen !== screen.id) return;
    const win = wins.find((w) => w.dataset.app === e.detail.app);
    if (win) open(win, false);
  });

  // Dock magnification, measured from where the icons sit at rest so it doesn't wobble.
  const dockIcons = (): HTMLElement[] => [...dockEl.querySelectorAll<HTMLElement>('i')];
  if (!reduceMotion) {
    dockEl.addEventListener('pointermove', (e) => {
      const icons = dockIcons();
      const k = scale();
      dockEl.classList.add('magnify');
      icons.forEach((ic) => ic.style.setProperty('--s', '1'));
      const centres = icons.map((ic) => { const r = ic.getBoundingClientRect(); return r.left + r.width / 2; });
      icons.forEach((ic, i) => {
        const t = Math.max(0, 1 - Math.abs(e.clientX - (centres[i] ?? 0)) / k / DOCK_RANGE);
        ic.style.setProperty('--s', (1 + DOCK_GROW * (0.5 - 0.5 * Math.cos(Math.PI * t))).toFixed(3));
      });
    });
    dockEl.addEventListener('pointerleave', () => {
      dockEl.classList.remove('magnify');
      dockIcons().forEach((ic) => ic.style.removeProperty('--s'));
    });
  }

  focusTopmost();
}
