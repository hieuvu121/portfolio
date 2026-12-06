// Tiny helpers for building HTML strings from content.js safely.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

// True when a field has something to show (non-empty string or non-empty list).
export const has = (v) => (Array.isArray(v) ? v.some((x) => String(x).trim()) : !!String(v ?? '').trim());
