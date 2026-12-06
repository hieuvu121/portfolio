// Photos: an iPhone Photos-style library (grid), albums, and a full-size viewer.
// Reads PHOTOS from content.ts; shows an empty state until photos are added.
import { playSound } from '../sound';
import { esc } from '../html';
import { PHOTOS, type Photo } from '../content';
import { makeWindow, type Rect } from './window';
import './photos.css';

type Tab = 'library' | 'albums';

const EMPTY_ICON = `
  <svg viewBox="0 0 64 52" aria-hidden="true">
    <rect x="10" y="2" width="50" height="38" rx="6" fill="none" stroke="currentColor" stroke-width="2.4" opacity=".45"/>
    <rect x="3" y="10" width="50" height="38" rx="6" fill="#fff" stroke="currentColor" stroke-width="2.4"/>
    <circle cx="18" cy="22" r="4" fill="currentColor"/>
    <path d="M6 44l13-12 9 8 8-6 15 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
  </svg>`;

export function buildPhotos(rect: Rect): HTMLElement {
  const win = makeWindow({ app: 'photos', title: 'Photos', rect, className: 'phwin' });
  win.querySelector('.mbar')!.insertAdjacentHTML('beforeend', `
    <span class="tb ph-tabs">
      <button type="button" data-tab="library">Library</button>
      <button type="button" data-tab="albums">Albums</button>
    </span>`);
  win.insertAdjacentHTML('beforeend', `
    <div class="ph-body"></div>
    <div class="ph-viewer" hidden>
      <button type="button" class="ph-close" aria-label="Close">✕</button>
      <button type="button" class="ph-nav prev" aria-label="Previous">‹</button>
      <figure><img alt=""><figcaption></figcaption></figure>
      <button type="button" class="ph-nav next" aria-label="Next">›</button>
    </div>`);

  const body = win.querySelector<HTMLElement>('.ph-body')!;
  const viewer = win.querySelector<HTMLElement>('.ph-viewer')!;
  const img = viewer.querySelector<HTMLImageElement>('img')!;
  const caption = viewer.querySelector<HTMLElement>('figcaption')!;
  let tab: Tab = 'library';
  let album: string | null = null;
  let shown: Photo[] = [];
  let index = 0;

  const grid = (list: Photo[]): string => `
    <div class="ph-grid">${list.map((p, i) => `
      <button type="button" class="ph-tile" data-i="${i}" title="${esc(p.caption)}">
        <img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="lazy">
      </button>`).join('')}</div>`;

  function render(): void {
    win.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    if (!PHOTOS.length) {
      body.innerHTML = `
        <div class="ph-empty">
          ${EMPTY_ICON}
          <h3>No Photos Yet</h3>
          <p>Photos and memories will appear here soon.</p>
        </div>`;
      return;
    }
    if (tab === 'library') {
      shown = PHOTOS;
      body.innerHTML = `<h2 class="ph-h">Library <span>${PHOTOS.length} photos</span></h2>${grid(shown)}`;
    } else if (album) {
      shown = PHOTOS.filter((p) => p.album === album);
      body.innerHTML = `<button type="button" class="ph-back">‹ Albums</button><h2 class="ph-h">${esc(album)} <span>${shown.length}</span></h2>${grid(shown)}`;
    } else {
      const albums = [...new Set(PHOTOS.map((p) => p.album).filter(Boolean))];
      body.innerHTML = `<h2 class="ph-h">Albums</h2>
        <div class="ph-albums">${albums.map((a) => {
          const list = PHOTOS.filter((p) => p.album === a);
          return `<button type="button" class="ph-album" data-album="${esc(a)}">
            <img src="${esc(list[0]?.src ?? '')}" alt="" loading="lazy">
            <b>${esc(a)}</b><span>${list.length}</span>
          </button>`;
        }).join('')}</div>`;
    }
  }

  function show(i: number): void {
    index = (i + shown.length) % shown.length;
    const p = shown[index];
    if (!p) return;
    img.src = p.src;
    img.alt = p.caption;
    caption.innerHTML = `<b>${esc(p.caption)}</b>${[p.place, p.date].filter(Boolean).map(esc).join(' · ')}`;
    viewer.hidden = false;
  }

  body.addEventListener('click', (e) => {
    const t = e.target as Element;
    const tile = t.closest<HTMLElement>('.ph-tile');
    const albumBtn = t.closest<HTMLElement>('.ph-album');
    if (tile) { playSound('click'); show(Number(tile.dataset.i)); }
    else if (albumBtn) { playSound('tick'); album = albumBtn.dataset.album ?? null; render(); }
    else if (t.closest('.ph-back')) { playSound('tick'); album = null; render(); }
  });
  win.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    playSound('tick');
    tab = b.dataset.tab as Tab;
    album = null;
    render();
  }));
  viewer.querySelector('.ph-close')!.addEventListener('click', () => { playSound('tick'); viewer.hidden = true; });
  viewer.querySelector('.prev')!.addEventListener('click', () => { playSound('tick'); show(index - 1); });
  viewer.querySelector('.next')!.addEventListener('click', () => { playSound('tick'); show(index + 1); });
  win.addEventListener('keydown', (e) => {
    if (viewer.hidden) return;
    if (e.key === 'ArrowLeft') show(index - 1);
    else if (e.key === 'ArrowRight') show(index + 1);
    else if (e.key === 'Escape') viewer.hidden = true;
    else return;
    e.stopPropagation();
    e.preventDefault();
  });

  render();
  return win;
}
