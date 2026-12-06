// Finder (dark mode), the text viewer that files open in, and the desktop icons.
// All three read the virtual file system in fs.ts.
import { playSound } from '../sound';
import { esc } from '../html';
import { emit } from '../events';
import { HOME, resolve, pathLabel, kindOf, sizeOf, type FsNode, type FsPath } from '../fs';
import { iconFor, finderDockIcon, terminalDockIcon, activityDockIcon } from '../icons';
import { renderFile } from '../markdown';
import { makeWindow, type Rect } from './window';
import './finder.css';

const SCREEN = 'scr-monitor';
type View = 'icons' | 'list';

/* ------------------------------------------------------------------ opening things */

let finder: FinderApi | null = null;
let editor: EditorApi | null = null;

/** Open a node: folders in Finder, web shortcuts in a new tab, files in the viewer. */
export function openPath(path: FsPath): void {
  const node = resolve(path);
  if (!node) return;
  if (node.kind === 'dir') {
    finder?.go(path);
    emit('open-app', { screen: SCREEN, app: 'finder' });
  } else if (node.url) {
    window.open(node.url, '_blank', 'noopener');
  } else {
    editor?.show(path);
    emit('open-app', { screen: SCREEN, app: 'editor' });
  }
}

// Links inside rendered files: app://contacts flies over to the laptop.
function wireLinks(root: HTMLElement): void {
  root.addEventListener('click', (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>('a');
    if (!a) return;
    e.stopPropagation();
    playSound('click');
    if (a.dataset.appLink) {
      e.preventDefault();
      emit('goto-screen', { name: 'Screen_Laptop', app: a.dataset.appLink });
    }
  });
}

/* ------------------------------------------------------------------ text viewer */

interface EditorApi { show(path: FsPath): void }

export function buildEditor(rect: Rect): HTMLElement {
  const win = makeWindow({ app: 'editor', title: 'about.md', rect, className: 'dark ewin' });
  const body = document.createElement('div');
  body.className = 'ebody';
  win.append(body);
  const title = win.querySelector<HTMLElement>('.wtitle');
  wireLinks(body);

  editor = {
    show(path) {
      const node = resolve(path);
      if (!node || node.kind !== 'file') return;
      if (title) title.textContent = node.name;
      body.innerHTML = renderFile(node.name, node.content);
      body.scrollTop = 0;
    },
  };
  editor.show(['about.md']);
  win.hidden = false; // about.md greets you when you sit down at the monitor
  return win;
}

/* ------------------------------------------------------------------ Finder */

interface FinderApi { go(path: FsPath): void }

const SIDEBAR: { label: string; path: FsPath }[] = [
  { label: 'Desktop', path: [] },
  { label: 'Experience', path: ['Experience'] },
  { label: 'Projects', path: ['Projects'] },
];

const VIEW_ICONS = {
  icons: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="1" width="6" height="6" rx="1.2"/><rect x="9" y="1" width="6" height="6" rx="1.2"/><rect x="1" y="9" width="6" height="6" rx="1.2"/><rect x="9" y="9" width="6" height="6" rx="1.2"/></svg>',
  list: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1" y="2" width="14" height="2" rx="1"/><rect x="1" y="7" width="14" height="2" rx="1"/><rect x="1" y="12" width="14" height="2" rx="1"/></svg>',
};

export function buildFinder(rect: Rect): HTMLElement {
  const win = makeWindow({ app: 'finder', title: 'Desktop', rect, className: 'dark fwin' });
  const bar = win.querySelector<HTMLElement>('.mbar')!;
  bar.insertAdjacentHTML('beforeend', `
    <span class="tb fnav"><button type="button" data-nav="back" title="Back">‹</button><button type="button" data-nav="forward" title="Forward">›</button></span>
    <span class="tb fview">
      <button type="button" data-view="icons" title="as Icons">${VIEW_ICONS.icons}</button>
      <button type="button" data-view="list" title="as List">${VIEW_ICONS.list}</button>
    </span>`);
  // The folder name sits next to the arrows, like Finder's toolbar.
  const title = win.querySelector<HTMLElement>('.wtitle')!;
  bar.querySelector('.fnav')!.after(title);

  win.insertAdjacentHTML('beforeend', `
    <div class="fbody">
      <aside class="fside">
        <p class="fside-h">Favorites</p>
        ${SIDEBAR.map((s, i) => `<button type="button" class="fside-i" data-side="${i}">${s.path.length ? '<span class="fside-ic">▢</span>' : '<span class="fside-ic">▭</span>'}${esc(s.label)}</button>`).join('')}
      </aside>
      <div class="fmain">
        <div class="fitems" tabindex="0"></div>
        <div class="fpath"></div>
      </div>
    </div>`);
  win.querySelectorAll<HTMLElement>('.fside-ic').forEach((ic, i) => { ic.innerHTML = i ? folderMini() : desktopMini(); });

  const items = win.querySelector<HTMLElement>('.fitems')!;
  const pathBar = win.querySelector<HTMLElement>('.fpath')!;
  const back = bar.querySelector<HTMLButtonElement>('[data-nav="back"]')!;
  const forward = bar.querySelector<HTMLButtonElement>('[data-nav="forward"]')!;

  const history: FsPath[] = [[]];
  let at = 0;
  let view: View = 'icons';
  let selected = -1;
  let children: FsNode[] = [];
  const cwd = (): FsPath => history[at] ?? [];

  function render(): void {
    const node = resolve(cwd());
    children = node?.kind === 'dir' ? node.children : [];
    const name = cwd().length ? cwd()[cwd().length - 1]! : 'Desktop';
    title.textContent = name;
    back.disabled = at === 0;
    forward.disabled = at === history.length - 1;
    win.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    win.querySelectorAll<HTMLElement>('[data-side]').forEach((b) => {
      b.classList.toggle('on', pathLabel(SIDEBAR[Number(b.dataset.side)]!.path) === pathLabel(cwd()));
    });

    items.className = `fitems ${view}`;
    if (!children.length) {
      items.innerHTML = '<p class="fempty">This folder is empty.</p>';
    } else if (view === 'icons') {
      items.innerHTML = children.map((c, i) => `
        <div class="fi" data-i="${i}">
          <span class="fi-icon">${iconFor(c)}</span>
          <span class="fi-name">${esc(c.name)}</span>
        </div>`).join('');
    } else {
      items.innerHTML = `
        <div class="fl-head"><span>Name</span><span>Date Modified</span><span>Size</span><span>Kind</span></div>
        ${children.map((c, i) => `
          <div class="fi fl-row" data-i="${i}">
            <span class="fl-name"><span class="fl-icon">${iconFor(c)}</span>${c.kind === 'dir' ? '<span class="fl-caret">›</span>' : ''}${esc(c.name)}</span>
            <span>${esc(c.date || '—')}</span><span>${esc(sizeOf(c))}</span><span>${esc(kindOf(c))}</span>
          </div>`).join('')}`;
    }
    const crumbs: string[] = ['harry', ...cwd()];
    pathBar.innerHTML = crumbs.map((c, i) => `<button type="button" data-crumb="${i}">${i ? folderMini() : desktopMini()}${esc(c)}</button>`).join('<span class="fsep">›</span>')
      + `<span class="fcount">${children.length} item${children.length === 1 ? '' : 's'}</span>`;
    select(-1);
  }

  function select(i: number): void {
    selected = Math.max(-1, Math.min(children.length - 1, i));
    items.querySelectorAll<HTMLElement>('.fi').forEach((el) => el.classList.toggle('sel', Number(el.dataset.i) === selected));
    items.querySelector('.fi.sel')?.scrollIntoView({ block: 'nearest' });
  }

  function go(path: FsPath): void {
    if (pathLabel(path) === pathLabel(cwd())) return;
    history.splice(at + 1);
    history.push(path);
    at = history.length - 1;
    render();
  }

  function openSelected(): void {
    const child = children[selected];
    if (!child) return;
    playSound('click');
    openPath([...cwd(), child.name]);
  }

  // Mouse: click selects, double-click opens, like the real Finder.
  items.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.fi');
    select(el ? Number(el.dataset.i) : -1);
    if (el) playSound('tick', 0.6);
  });
  items.addEventListener('dblclick', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.fi');
    if (!el) return;
    select(Number(el.dataset.i));
    openSelected();
  });
  win.addEventListener('pointerdown', () => items.focus({ preventScroll: true }));

  // Keyboard: arrows move, Enter / ⌘↓ open, ⌫ / ⌘↑ go up, Space previews.
  win.addEventListener('keydown', (e) => {
    if ((e.target as Element).closest('input, textarea')) return;
    const cols = view === 'icons' ? Math.max(1, Math.floor(items.clientWidth / 112)) : 1;
    const moves: Record<string, number> = { ArrowRight: view === 'icons' ? 1 : 0, ArrowLeft: view === 'icons' ? -1 : 0, ArrowDown: cols, ArrowUp: -cols };
    if (e.key in moves && !e.metaKey) {
      e.preventDefault();
      select(selected < 0 ? 0 : selected + (moves[e.key] ?? 0));
    } else if (e.key === 'Enter' || (e.metaKey && e.key === 'ArrowDown') || e.key === ' ') {
      e.preventDefault();
      openSelected();
    } else if (e.key === 'Backspace' || (e.metaKey && e.key === 'ArrowUp')) {
      e.preventDefault();
      if (cwd().length) go(cwd().slice(0, -1));
    } else return;
    e.stopPropagation();
  });

  const step = (d: number): void => {
    const to = at + d;
    if (to < 0 || to >= history.length) return;
    playSound('tick');
    at = to;
    render();
  };
  back.addEventListener('click', (e) => { e.stopPropagation(); step(-1); });
  forward.addEventListener('click', (e) => { e.stopPropagation(); step(1); });
  win.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    playSound('tick');
    view = b.dataset.view as View;
    render();
  }));
  win.querySelectorAll<HTMLElement>('[data-side]').forEach((b) => b.addEventListener('click', () => {
    playSound('tick');
    go(SIDEBAR[Number(b.dataset.side)]!.path);
  }));
  pathBar.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-crumb]');
    if (!b) return;
    playSound('tick');
    go(cwd().slice(0, Number(b.dataset.crumb)));
  });

  finder = { go };
  render();
  return win;
}

/* ------------------------------------------------------------------ desktop icons */

export function initDesktop(): void {
  const dockIcon = document.querySelector<HTMLElement>(`#${SCREEN} .dfinder`);
  if (dockIcon) dockIcon.innerHTML = finderDockIcon;
  const termIcon = document.querySelector<HTMLElement>(`#${SCREEN} .dterm`);
  if (termIcon) termIcon.innerHTML = terminalDockIcon;
  const activityIcon = document.querySelector<HTMLElement>(`#${SCREEN} .dactivity`);
  if (activityIcon) activityIcon.innerHTML = activityDockIcon;
  const desk = document.querySelector<HTMLElement>(`#${SCREEN} .desktop`);
  if (!desk) return;
  desk.innerHTML = HOME.children.map((c) => `
    <div class="dicon" data-name="${esc(c.name)}" tabindex="-1">
      <span class="dicon-img">${iconFor(c)}</span>
      <span class="dicon-name">${esc(c.name)}</span>
    </div>`).join('');
  const icons = [...desk.querySelectorAll<HTMLElement>('.dicon')];
  const selectIcon = (el: HTMLElement | null): void => icons.forEach((i) => i.classList.toggle('sel', i === el));

  desk.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.dicon');
    selectIcon(el);
    if (el) playSound('tick', 0.6);
  });
  desk.addEventListener('dblclick', (e) => {
    const el = (e.target as Element).closest<HTMLElement>('.dicon');
    if (!el?.dataset.name) return;
    playSound('click');
    openPath([el.dataset.name]);
  });
  // Clicking empty wallpaper clears the selection.
  document.querySelector(`#${SCREEN}`)?.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest('.dicon')) selectIcon(null);
  });
}

/* ------------------------------------------------------------------ tiny sidebar glyphs */

function folderMini(): string {
  return '<svg class="mini" viewBox="0 0 16 13" aria-hidden="true"><path d="M1 3a1.5 1.5 0 0 1 1.5-1.5h3.6l1.3 1.3h6.1A1.5 1.5 0 0 1 15 4.3V11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 1 11z" fill="#5AB4F5"/></svg>';
}
function desktopMini(): string {
  return '<svg class="mini" viewBox="0 0 16 13" aria-hidden="true"><rect x="1" y="1" width="14" height="9" rx="1.5" fill="none" stroke="#5AB4F5" stroke-width="1.4"/><path d="M5 12.3h6" stroke="#5AB4F5" stroke-width="1.4" stroke-linecap="round"/></svg>';
}
