import type * as THREE from 'three';

/** One HTML screen placed on the 3D model (see main.ts). */
export interface ScreenInfo {
  /** Blender object name, e.g. "Screen_Monitor". */
  name: string;
  /** The .mac element shown on the screen. */
  el: HTMLElement;
  /** Wrapper that carries the CSS3D transform while the screen is in 3D. */
  holder: HTMLElement;
  worldW: number;
  worldH: number;
  hint: string;
  /** Top-level object (e.g. "Monitor") that a click selects. */
  device: THREE.Object3D;
  /** Width of the screen in CSS pixels. */
  cssWidth: number;
  right: THREE.Vector3;
  up: THREE.Vector3;
  centre: THREE.Vector3;
  normal: THREE.Vector3;
}

export type ScreenMap = Record<string, ScreenInfo>;
