// Music: an Apple Music-style "Replay" page built from the Spotify Wrapped card.
// Spotify does not allow the Wrapped page to be embedded, so the card image and its
// top artists / songs are shown here, with a link out to the real Wrapped page.
// Songs that have a Spotify link get a play button that loads Spotify's player.
import { playSound } from '../sound';
import { esc } from '../html';
import { MUSIC, PROFILE } from '../content';
import { makeWindow, type Rect } from './window';
import './music.css';

const trackId = (url: string): string | null => /open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]+)/.exec(url)?.[1] ?? null;
const initials = (name: string): string => name.split(/\s+/).map((w) => w[0] ?? '').join('').slice(0, 2).toUpperCase();
const HUES = [338, 18, 262, 200, 150];

export function buildMusic(rect: Rect): HTMLElement {
  const win = makeWindow({ app: 'music', title: 'Music', rect, className: 'dark muwin' });
  const first = PROFILE.name.split(' ')[0] ?? PROFILE.name;
  win.insertAdjacentHTML('beforeend', `
    <div class="mu-body">
      <aside class="mu-side">
        <p class="mu-side-h">Library</p>
        <button type="button" class="mu-side-i on" data-jump="top">Replay ${MUSIC.year}</button>
        <button type="button" class="mu-side-i" data-jump="artists">Top Artists</button>
        <button type="button" class="mu-side-i" data-jump="songs">Top Songs</button>
      </aside>
      <div class="mu-main">
        <header class="mu-hero" data-section="top">
          <img class="mu-card" src="${esc(MUSIC.card)}" alt="${esc(first)}'s Spotify Wrapped ${MUSIC.year} card">
          <div class="mu-hero-text">
            <p class="mu-kicker">REPLAY ${MUSIC.year}</p>
            <h2>${esc(first)}'s year in music</h2>
            <p class="mu-sub">Top artists and songs from Spotify Wrapped.</p>
            <a class="mu-btn" href="${esc(MUSIC.wrapped)}" target="_blank" rel="noopener">View my Wrapped ↗</a>
          </div>
        </header>

        <section data-section="artists">
          <h3>Top Artists</h3>
          <div class="mu-artists">
            ${MUSIC.artists.map((a, i) => `
              <div class="mu-artist">
                <span class="mu-avatar" style="--h:${HUES[i % HUES.length]}">${esc(initials(a))}<b>${i + 1}</b></span>
                <span class="mu-artist-name">${esc(a)}</span>
              </div>`).join('')}
          </div>
        </section>

        <section data-section="songs">
          <h3>Top Songs</h3>
          <ol class="mu-songs">
            ${MUSIC.songs.map((s, i) => {
              const id = trackId(s.spotify);
              return `
              <li class="mu-song${id ? ' playable' : ''}"${id ? ` data-track="${id}"` : ''}>
                <span class="mu-rank">${i + 1}</span>
                <span class="mu-art" style="--h:${HUES[i % HUES.length]}">♪</span>
                <span class="mu-title">${esc(s.title)}${s.artist ? `<em>${esc(s.artist)}</em>` : ''}</span>
                ${id ? '<button type="button" class="mu-play" aria-label="Play">▶</button>' : ''}
              </li>`;
            }).join('')}
          </ol>
        </section>
      </div>
    </div>
    <div class="mu-player" hidden></div>`);

  const main = win.querySelector<HTMLElement>('.mu-main')!;
  const player = win.querySelector<HTMLElement>('.mu-player')!;

  // Sidebar jumps to a section.
  win.querySelectorAll<HTMLElement>('[data-jump]').forEach((b) => b.addEventListener('click', () => {
    playSound('tick');
    win.querySelectorAll('.mu-side-i').forEach((x) => x.classList.toggle('on', x === b));
    main.querySelector<HTMLElement>(`[data-section="${b.dataset.jump}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));

  // Play a song in Spotify's embedded player.
  win.querySelectorAll<HTMLElement>('.mu-song.playable').forEach((row) => row.addEventListener('click', () => {
    playSound('click');
    win.querySelectorAll('.mu-song').forEach((x) => x.classList.toggle('on', x === row));
    player.hidden = false;
    player.innerHTML = `<iframe title="Spotify player" src="https://open.spotify.com/embed/track/${row.dataset.track}?utm_source=generator&theme=0" width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
  }));
  win.querySelector('.mu-btn')?.addEventListener('click', () => playSound('click'));

  // Closing the window stops the music.
  win.addEventListener('winclose', () => { player.innerHTML = ''; player.hidden = true; });
  return win;
}
