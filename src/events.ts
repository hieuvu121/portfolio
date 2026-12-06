// Custom events the modules use to talk to each other, typed for addEventListener.

export interface ScreenChangeDetail {
  /** Blender object name of the screen, e.g. "Screen_Laptop". */
  name: string;
  /** true once the camera has finished zooming in; false as it starts leaving. */
  zoomed: boolean;
}

export interface GotoScreenDetail {
  /** Screen to fly to, e.g. "Screen_Laptop". */
  name: string;
  /** App window to open on arrival, e.g. "contacts". */
  app?: string;
}

export interface OpenAppDetail {
  /** id of the .mac element, e.g. "scr-laptop". */
  screen: string;
  app: string;
}

declare global {
  interface WindowEventMap {
    screenchange: CustomEvent<ScreenChangeDetail>;
    'goto-screen': CustomEvent<GotoScreenDetail>;
    'open-app': CustomEvent<OpenAppDetail>;
    'laptop-key': Event;
  }
}

export function emit<K extends 'screenchange' | 'goto-screen' | 'open-app'>(
  type: K,
  detail: WindowEventMap[K] extends CustomEvent<infer D> ? D : never,
): void {
  window.dispatchEvent(new CustomEvent(type, { detail }));
}
