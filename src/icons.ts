// Hand-drawn SVG icons in the spirit of macOS (not copies of Apple's artwork).
import type { FsNode } from './fs';
import { extOf } from './fs';

export const folderIcon = (): string => `
  <svg viewBox="0 0 64 52" aria-hidden="true">
    <path d="M3 9a5 5 0 0 1 5-5h15.5l5 5H56a5 5 0 0 1 5 5v2H3z" fill="#3D96E2"/>
    <rect x="3" y="12" width="58" height="37" rx="5" fill="#5EB3F6"/>
    <rect x="3" y="12" width="58" height="2" fill="#8CCBFA" opacity=".8"/>
  </svg>`;

function docIcon(label: string, accent: string): string {
  return `
  <svg viewBox="0 0 52 64" aria-hidden="true">
    <path d="M6 2h28l14 14v42a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z" fill="#F4F4F6"/>
    <path d="M34 2v10a4 4 0 0 0 4 4h10z" fill="#D2D2D8"/>
    <rect x="9" y="26" width="26" height="2.4" rx="1.2" fill="#C7C7CD"/>
    <rect x="9" y="32" width="32" height="2.4" rx="1.2" fill="#C7C7CD"/>
    <rect x="9" y="38" width="22" height="2.4" rx="1.2" fill="#C7C7CD"/>
    <text x="25" y="56" text-anchor="middle" font-family="SF Mono, Menlo, monospace" font-size="10" font-weight="700" fill="${accent}">${label}</text>
  </svg>`;
}

const linkIcon = (): string => `
  <svg viewBox="0 0 52 64" aria-hidden="true">
    <path d="M6 2h28l14 14v42a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z" fill="#F4F4F6"/>
    <path d="M34 2v10a4 4 0 0 0 4 4h10z" fill="#D2D2D8"/>
    <circle cx="25" cy="37" r="13" fill="#2F86F6"/>
    <path d="M12 37h26M25 24c-4.5 4-4.5 22 0 26M25 24c4.5 4 4.5 22 0 26" fill="none" stroke="#fff" stroke-width="1.6" opacity=".9"/>
  </svg>`;

export function iconFor(node: FsNode): string {
  if (node.kind === 'dir') return folderIcon();
  switch (extOf(node.name)) {
    case 'md': return docIcon('MD', '#6E6E73');
    case 'json': return docIcon('{ }', '#B8741A');
    case 'webloc': return linkIcon();
    default: return docIcon('TXT', '#6E6E73');
  }
}

/** Dock icon for Finder: a two-tone smiling face. */
export const finderDockIcon = `
  <svg viewBox="0 0 46 46" aria-hidden="true">
    <rect width="46" height="46" fill="#1F8BF2"/>
    <path d="M0 0h24c-3 8-4 15-3.4 23H24c-.6 8 .4 15 2 23H0z" fill="#73C3FB"/>
    <path d="M14 14v6M32 14v6" stroke="#0C2C4F" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M11 31c7 5 17 5 24 0" fill="none" stroke="#0C2C4F" stroke-width="2.4" stroke-linecap="round"/>
  </svg>`;

/** Dock icon for the text viewer (shown only while a file is open). */
export const editorDockIcon = `
  <svg viewBox="0 0 46 46" aria-hidden="true">
    <rect width="46" height="46" fill="#F5F5F7"/>
    <rect x="9" y="7" width="28" height="33" rx="3" fill="#fff" stroke="#D0D0D6"/>
    <path d="M14 15h18M14 21h18M14 27h12" stroke="#A0A0A8" stroke-width="2" stroke-linecap="round"/>
    <path d="M30 33l8-8 3 3-8 8h-3z" fill="#FF9F0A"/>
  </svg>`;

/** Dock icon for Terminal: a dark window with a prompt. */
export const terminalDockIcon = `
  <svg viewBox="0 0 46 46" aria-hidden="true">
    <rect width="46" height="46" fill="#2A2A2D"/>
    <rect width="46" height="9" fill="#4A4A4F"/>
    <rect x="3" y="11" width="40" height="32" rx="3" fill="#151517"/>
    <path d="M9 19l6 5-6 5" fill="none" stroke="#E8E8EC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18 31h11" stroke="#E8E8EC" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`;

/** Dock icon for Activity Monitor: a dark monitor with a green load graph. */
export const activityDockIcon = `
  <svg viewBox="0 0 46 46" aria-hidden="true">
    <rect width="46" height="46" fill="#1C1C1E"/>
    <path d="M6 12h34M6 20h34M6 28h34M6 36h34" stroke="#2E3A2F" stroke-width="1"/>
    <path d="M5 33l6-3 4 4 5-12 5 7 4-15 4 10 4-4 4 6" fill="none" stroke="#32D74B" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;

/** Dock icon for Photos: a pinwheel of coloured petals. */
export const photosDockIcon = (() => {
  const colors = ['#FF9500', '#FFCC00', '#A4D24B', '#34C759', '#32ADE6', '#5856D6', '#AF52DE', '#FF2D55'];
  const petals = colors.map((c, i) =>
    `<ellipse cx="23" cy="13.5" rx="5.6" ry="9.5" fill="${c}" opacity=".88" transform="rotate(${i * 45} 23 23)"/>`).join('');
  return `<svg viewBox="0 0 46 46" aria-hidden="true"><rect width="46" height="46" fill="#fff"/>${petals}</svg>`;
})();

/** Dock icon for Music: a white note on a pink-red gradient. */
export const musicDockIcon = `
  <svg viewBox="0 0 46 46" aria-hidden="true">
    <defs><linearGradient id="mu-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF5E7E"/><stop offset="1" stop-color="#F01F45"/></linearGradient></defs>
    <rect width="46" height="46" fill="url(#mu-g)"/>
    <path d="M19 31V14.5l13-3V27" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/>
    <ellipse cx="16" cy="31" rx="4.2" ry="3.4" fill="#fff"/><ellipse cx="29" cy="27.5" rx="4.2" ry="3.4" fill="#fff"/>
  </svg>`;
