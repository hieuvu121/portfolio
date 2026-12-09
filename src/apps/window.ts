// Builds the shell of a macOS window: title bar with traffic lights, then the app's
// own content is appended by the caller. windows.ts makes every .mwin interactive.

export interface Rect { left: number; top: number; width: number; height: number }

interface WindowOptions {
  /** id used by the dock (data-app) and windows.ts. */
  app: string;
  title: string;
  rect: Rect;
  /** Extra classes, e.g. "cwin dark". */
  className?: string;
  /** Extra HTML placed in the title bar after the title (toolbar buttons…). */
  toolbar?: string;
  hidden?: boolean;
}

export function makeWindow({ app, title, rect, className = '', toolbar = '', hidden = true }: WindowOptions): HTMLElement {
  const win = document.createElement('div');
  win.className = `mwin ${className}`.trim();
  win.dataset.app = app;
  win.hidden = hidden;
  setRect(win, rect);
  win.innerHTML = `
    <div class="mbar"><span class="lights" aria-hidden="true"><i></i><i></i><i></i></span><span class="wtitle">${title}</span>${toolbar}</div>`;
  return win;
}

export function setRect(el: HTMLElement, rect: Rect): void {
  el.style.left = `${rect.left}px`;
  el.style.top = `${rect.top}px`;
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
}
