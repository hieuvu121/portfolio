// Renders markdown the way a code editor's live preview does: one row per source line
// (with line numbers), headings and emphasis styled, but the markdown markers (#, -,
// **, [ ]) kept visible in a faint colour so it still reads as a .md file.
import { esc } from './html';

const mk = (s: string): string => `<span class="md-mk">${s}</span>`;

function inline(src: string): string {
  let s = esc(src);
  s = s.replace(/`([^`]+)`/g, (_m, code: string) => `<code>${mk('`')}${code}${mk('`')}</code>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, (_m, t: string) => `<strong>${mk('**')}${t}${mk('**')}</strong>`);
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, (_m, pre: string, t: string) => `${pre}<em>${mk('*')}${t}${mk('*')}</em>`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, href: string) => {
    const app = href.startsWith('app://') ? href.slice(6) : '';
    const attrs = app ? `href="#" data-app-link="${app}"` : `href="${href}" target="_blank" rel="noopener"`;
    return `<a ${attrs} title="${href}">${mk('[')}${text}${mk(']')}</a>`;
  });
  return s;
}

export function renderMarkdown(src: string): string {
  const rows = src.split('\n').map((line) => {
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    if (h) return `<div class="md-row md-h${h[1]!.length}">${mk(`${h[1]} `)}${inline(h[2]!)}</div>`;
    const li = /^(\s*)[-*]\s+(.*)$/.exec(line);
    if (li) return `<div class="md-row md-li">${mk('- ')}${inline(li[2]!)}</div>`;
    if (/^---+$/.test(line.trim())) return `<div class="md-row md-hr">${mk(esc(line))}</div>`;
    return `<div class="md-row">${line.trim() ? inline(line) : '&nbsp;'}</div>`;
  });
  return `<div class="md">${rows.join('')}</div>`;
}

export function renderJson(src: string): string {
  const rows = src.split('\n').map((line) => {
    const s = esc(line)
      .replace(/(&quot;[^&]*?&quot;)(\s*:)/g, '<span class="js-key">$1</span>$2')
      .replace(/(:\s*|^\s*)(&quot;[^&]*?&quot;)/g, '$1<span class="js-str">$2</span>')
      .replace(/\b(\d+(\.\d+)?)\b/g, '<span class="js-num">$1</span>');
    return `<div class="md-row">${s || '&nbsp;'}</div>`;
  });
  return `<div class="md md-code">${rows.join('')}</div>`;
}

/** Pick a renderer from the file name. */
export function renderFile(name: string, content: string): string {
  if (!content) return '<div class="md md-empty"><div class="md-row">&nbsp;</div></div>';
  if (name.endsWith('.json')) return renderJson(content);
  if (name.endsWith('.md')) return renderMarkdown(content);
  return `<div class="md md-code">${content.split('\n').map((l) => `<div class="md-row">${esc(l) || '&nbsp;'}</div>`).join('')}</div>`;
}
