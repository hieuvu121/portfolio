// Contacts app: an iPhone-style contact card built from CONTACT / PROFILE.
import { playSound } from '../sound';
import { PROFILE, CONTACT } from '../content';
import { esc } from '../html';
import { makeWindow, type Rect } from './window';

const handle = (url: string): string => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const ICONS: Record<string, string> = {
  mail: '<path d="M3 6.5h18v11H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.5 7l8.5 6.5L20.5 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  phone: '<path d="M7 3.5l3 4-2 2.2a11 11 0 0 0 6.3 6.3l2.2-2 4 3-1.6 3.2C11.5 20.5 3.5 12.5 3.8 5.1z" fill="currentColor"/>',
  linkedin: '<rect x="3.5" y="3.5" width="17" height="17" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10.5v6M8 7.6v.1M11.5 16.5v-6m0 2.6c0-1.6 1-2.7 2.4-2.7s2.1 1 2.1 2.7v3.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  github: '<path d="M12 3.2a8.8 8.8 0 0 0-2.8 17.2c.4.1.6-.2.6-.4v-1.6c-2.4.5-2.9-1-2.9-1-.4-1-1-1.3-1-1.3-.8-.5.1-.5.1-.5.9.1 1.3.9 1.3.9.8 1.3 2 1 2.5.7.1-.6.3-1 .6-1.2-1.9-.2-4-1-4-4.3 0-1 .3-1.7.9-2.3-.1-.2-.4-1.1.1-2.3 0 0 .7-.2 2.4.9a8.3 8.3 0 0 1 4.4 0c1.7-1.1 2.4-.9 2.4-.9.5 1.2.2 2.1.1 2.3.6.6.9 1.4.9 2.3 0 3.4-2.1 4.1-4 4.3.3.3.6.8.6 1.6v2.4c0 .2.2.5.6.4A8.8 8.8 0 0 0 12 3.2z" fill="currentColor"/>',
  cv: '<path d="M6.5 3.5h7l4 4v13h-11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v6.5m-2.8-2.8L12 16.5l2.8-2.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
};
const icon = (name: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

interface Action { label: string; icon: string; href: string; ext?: boolean; download?: boolean }
interface Row { label: string; value: string; copy?: string; href?: string; plain?: boolean; status?: boolean }

export function buildContacts(rect: Rect): HTMLElement {
  const c = CONTACT;
  const initials = PROFILE.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const actions = ([
    c.email && { label: 'mail', icon: 'mail', href: `mailto:${c.email}` },
    c.phone && { label: 'call', icon: 'phone', href: `tel:${c.phone.replace(/\s/g, '')}` },
    c.linkedin && { label: 'LinkedIn', icon: 'linkedin', href: c.linkedin, ext: true },
    c.github && { label: 'GitHub', icon: 'github', href: c.github, ext: true },
    c.cv && { label: 'CV', icon: 'cv', href: c.cv, download: true },
  ] as (Action | '')[]).filter((a): a is Action => !!a);

  const rows = ([
    c.email && { label: 'email', value: c.email, copy: c.email },
    c.phone && { label: 'phone', value: c.phone, copy: c.phone },
    c.linkedin && { label: 'linkedin', value: handle(c.linkedin), href: c.linkedin },
    c.github && { label: 'github', value: handle(c.github), href: c.github },
    c.location && { label: 'location', value: c.location, plain: true },
    c.status && { label: 'status', value: c.status, plain: true, status: true },
  ] as (Row | '')[]).filter((r): r is Row => !!r);

  const win = makeWindow({ app: 'contacts', title: 'Contacts', rect, className: 'cwin' });
  win.insertAdjacentHTML('beforeend', `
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
    </div>`);

  win.querySelectorAll('.cactions a, .crow a').forEach((a) => a.addEventListener('click', () => playSound('click')));
  win.querySelectorAll<HTMLButtonElement>('.ccopy').forEach((btn) => btn.addEventListener('click', async (e) => {
    e.stopPropagation();
    playSound('click');
    await copyText(btn.dataset.copy ?? '');
    btn.textContent = 'Copied ✓';
    btn.classList.add('done');
    setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('done'); }, 1600);
  }));
  return win;
}

export async function copyText(text: string): Promise<void> {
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
