// The "browser" on the monitor: a tiny site (Home, About, Experience, Projects)
// rendered from content.js, with a working address bar and back / forward arrows.
import { playSound } from './sound.js';
import { esc, has } from './html.js';
import { PROFILE, ABOUT, EXPERIENCE, PROJECTS } from './content.js';

const DOMAIN = 'harry.dev';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SECTIONS = [
  { path: 'about', label: 'About' },
  { path: 'experience', label: 'Experience', list: EXPERIENCE },
  { path: 'projects', label: 'Projects', list: PROJECTS },
];

const titleOf = (section, item) => (section === 'experience' ? item.role : item.name);
const metaOf = (section, item) => (section === 'experience' ? [item.org, item.location] : []).filter(has);
const chips = (list, cls = 'chip') => (has(list) ? `<div class="chips">${list.map((x) => `<span class="${cls}">${esc(x)}</span>`).join('')}</div>` : '');
const ext = (href, label) => `<a class="ext" href="${esc(href)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const urlFor = (path) => (path ? `${DOMAIN}/${path}` : DOMAIN);

/* ------------------------------------------------------------------ pages */

function home() {
  return `
    <div class="home">
      <h1>${esc(PROFILE.name)}</h1>
      <p class="sub">${esc(PROFILE.title)}</p>
      <nav aria-label="Showcase">
        ${SECTIONS.map((s) => `<a data-path="${s.path}">${esc(s.label.toUpperCase())}</a>`).join('')}
      </nav>
      <p class="foot">© ${new Date().getFullYear()} ${esc(PROFILE.name)}</p>
    </div>`;
}

function siteNav(current) {
  return `
    <header class="site-nav">
      <a class="brand" data-path="">${esc(PROFILE.name)}</a>
      <nav>${SECTIONS.map((s) => `<a data-path="${s.path}"${s.path === current ? ' class="on"' : ''}>${esc(s.label)}</a>`).join('')}</nav>
    </header>`;
}

function about() {
  const e = ABOUT.education;
  return `
    <main class="doc-page">
      <h2 class="page-title">About</h2>
      ${has(ABOUT.intro) ? `<p class="lede">${esc(ABOUT.intro)}</p>` : ''}

      ${e ? `
      <section class="block">
        <h3>Education</h3>
        <div class="card">
          <div class="row-between"><strong>${esc(e.school)}</strong><span class="period">${esc(e.period)}</span></div>
          <div class="row-between muted"><span>${esc(e.degree)}</span><span>${esc(e.location)}</span></div>
          ${has(e.notes) ? `<ul class="ticks">${e.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        </div>
      </section>` : ''}

      ${ABOUT.skills ? `
      <section class="block">
        <h3>Skills</h3>
        <div class="skills">
          ${Object.entries(ABOUT.skills).map(([group, list]) => `
            <div class="skill-group"><h4>${esc(group)}</h4>${chips(list)}</div>`).join('')}
        </div>
      </section>` : ''}

      ${has(ABOUT.awards) ? `
      <section class="block">
        <h3>Awards &amp; Activities</h3>
        ${ABOUT.awards.map((a) => `
          <div class="card">
            <div class="row-between"><strong>${esc(a.name)}</strong><span class="period">${esc(a.date)}</span></div>
            ${has(a.text) ? `<p>${esc(a.text)}</p>` : ''}
            <div class="row-between">${chips(a.stack)}${a.repo ? ext(a.repo, 'GitHub') : ''}</div>
          </div>`).join('')}
      </section>` : ''}
    </main>`;
}

function listPage(section) {
  const s = SECTIONS.find((x) => x.path === section);
  return `
    <main class="doc-page">
      <h2 class="page-title">${esc(s.label)}</h2>
      <div class="entries">
        ${s.list.map((item, i) => `
          <a class="entry" data-path="${section}/${esc(item.id)}" style="--i:${i}">
            <div class="row-between">
              <h3>${esc(titleOf(section, item))}</h3>
              <span class="period">${esc(item.period)}</span>
            </div>
            ${metaOf(section, item).length ? `<p class="muted">${metaOf(section, item).map(esc).join(' · ')}</p>` : ''}
            ${has(item.about) ? `<p class="entry-about">${esc(item.about)}</p>` : ''}
            ${chips(item.stack)}
            <span class="entry-go" aria-hidden="true">→</span>
          </a>`).join('')}
      </div>
    </main>`;
}

function textBlock(title, value) {
  if (!has(value)) return '';
  const body = Array.isArray(value)
    ? `<ul>${value.filter(has).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
    : `<p>${esc(value)}</p>`;
  return `<section class="block"><h3>${esc(title)}</h3>${body}</section>`;
}

function detailPage(section, item) {
  const s = SECTIONS.find((x) => x.path === section);
  const i = s.list.indexOf(item);
  const prev = s.list[i - 1];
  const next = s.list[i + 1];
  const meta = [...metaOf(section, item), item.period].filter(has);
  const links = [item.repo && ext(item.repo, 'GitHub'), item.live && ext(item.live, 'Live')].filter(Boolean);
  return `
    <main class="doc-page detail">
      <a class="crumb" data-path="${section}">‹ ${esc(s.label)}</a>
      <h2 class="page-title">${esc(titleOf(section, item))}</h2>
      <p class="muted">${meta.map(esc).join(' · ')}</p>
      <div class="row-between detail-bar">${chips(item.stack)}<div class="links">${links.join('')}</div></div>
      ${has(item.results) ? `<div class="results">${item.results.filter(has).map((r) => `<div class="result">${esc(r)}</div>`).join('')}</div>` : ''}
      ${textBlock('About', item.about)}
      ${textBlock('Why I did it', item.why)}
      ${textBlock('What I did', item.did)}
      ${textBlock('What I learned', item.learned)}
      <nav class="pager">
        ${prev ? `<a data-path="${section}/${esc(prev.id)}">‹ ${esc(titleOf(section, prev))}</a>` : '<span></span>'}
        ${next ? `<a data-path="${section}/${esc(next.id)}">${esc(titleOf(section, next))} ›</a>` : '<span></span>'}
      </nav>
    </main>`;
}

// Headline numbers count up from zero when a detail page opens.
function countUp(root) {
  if (reduceMotion) return;
  root.querySelectorAll('.result').forEach((el, n) => {
    const text = el.textContent;
    const m = text.match(/\d[\d,]*(\.\d+)?/);
    const target = m && parseFloat(m[0].replace(/,/g, ''));
    if (!target) return;
    const before = text.slice(0, m.index);
    const after = text.slice(m.index + m[0].length);
    const decimals = m[1] ? m[1].length - 1 : 0;
    const fmt = (v) => (m[0].includes(',') ? Math.round(v).toLocaleString('en-US') : v.toFixed(decimals));
    const start = performance.now() + 150 + n * 90;
    const dur = 1000;
    el.textContent = before + fmt(0) + after;
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / dur));
      el.textContent = before + fmt(target * (1 - (1 - t) ** 3)) + after;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function pageFor(path) {
  const [section, id] = path.split('/');
  const s = SECTIONS.find((x) => x.path === section);
  if (!s) return { html: home(), home: true };
  if (section === 'about') return { html: siteNav(section) + about() };
  const item = id && s.list.find((x) => x.id === id);
  return { html: siteNav(section) + (item ? detailPage(section, item) : listPage(section)) };
}

/* ------------------------------------------------------------------ browser */

export function initShowcase() {
  const site = document.querySelector('#site');
  if (!site) return;
  const urlText = document.querySelector('#url-text');
  const peek = document.querySelector('#peek');
  const back = document.querySelector('[data-nav="back"]');
  const forward = document.querySelector('[data-nav="forward"]');
  const history = [''];
  let at = 0;

  function render() {
    const path = history[at];
    const page = pageFor(path);
    site.innerHTML = `<div class="view${page.home ? ' view-home' : ''}">${page.html}</div>`;
    site.scrollTop = 0;
    countUp(site);
    urlText.textContent = urlFor(path);
    back.classList.toggle('off', at === 0);
    forward.classList.toggle('off', at === history.length - 1);
    peek.hidden = true;
  }
  function go(path) {
    if (path === history[at]) { site.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    history.splice(at + 1);
    history.push(path);
    at = history.length - 1;
    render();
  }

  site.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    e.stopPropagation();
    playSound('click');
    if (a.dataset.path !== undefined) {
      e.preventDefault();
      go(a.dataset.path);
    }
  });
  const step = (d) => (e) => {
    e.stopPropagation();
    const to = at + d;
    if (to < 0 || to >= history.length) return;
    playSound('tick');
    at = to;
    render();
  };
  back.addEventListener('click', step(-1));
  forward.addEventListener('click', step(1));

  // Hovering a link shows its address in the corner, like a real browser.
  site.addEventListener('mouseover', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    peek.textContent = a.dataset.path !== undefined ? urlFor(a.dataset.path) : a.href.replace(/^https?:\/\//, '');
    peek.hidden = false;
  });
  site.addEventListener('mouseout', (e) => {
    if (e.target.closest('a') && !e.relatedTarget?.closest?.('a')) peek.hidden = true;
  });

  render();
}
