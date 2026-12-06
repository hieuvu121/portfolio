// Tiny helpers for building HTML strings from content.ts safely, and for DOM lookups.

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

// True when a field has something to show (non-empty string or non-empty list).
export const has = (v: unknown): boolean =>
  Array.isArray(v) ? v.some((x) => String(x).trim() !== '') : String(v ?? '').trim() !== '';

// querySelector that throws a clear error instead of returning null.
export function must<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}
