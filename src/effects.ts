// Small touches in the 3D room: devices glow when hovered, screens cast light on the
// desk, the coffee steams, the basketball bounces when clicked, and laptop keys press.
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { playSound } from './sound';
import type { ScreenMap } from './types';

interface EffectsOptions {
  scene: THREE.Scene;
  root: THREE.Object3D;
  screens: ScreenMap;
  night: boolean;
}

export interface Effects {
  ball: THREE.Object3D | undefined;
  setHover(name: string | null): void;
  bounce(): void;
  pressKey(): void;
  /** Advance everything; returns true when the 3D view needs to be redrawn. */
  update(dt: number, opts: { roomVisible: boolean }): boolean;
}

type GlowMaterial = THREE.MeshStandardMaterial;
interface Glow { mats: { m: GlowMaterial; base: THREE.Color }[]; g: number; target: number }

const GLOW_COLOR = new THREE.Color(0x9db8ff);
const GLOW_AMOUNT = 0.24;         // how strongly a hovered device lights up
const KEY_TRAVEL = 0.0015;        // metres a laptop key moves when pressed
const VERTS_PER_KEY = 24;         // each key in "Laptop_Keys" is a 24-vertex box

export function createEffects({ scene, root, screens, night }: EffectsOptions): Effects {
  RectAreaLightUniformsLib.init();
  const list = Object.values(screens);
  let time = 0;

  /* -------------------------------------------------------------- hover glow */
  const glows: Record<string, Glow> = {};
  for (const s of list) {
    const mats: Glow['mats'] = [];
    s.device.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return; // skips the screen "hole"
      const m = o.material.clone();
      o.material = m;
      mats.push({ m, base: m.emissive.clone().multiplyScalar(m.emissiveIntensity) });
    });
    glows[s.name] = { mats, g: 0, target: 0 };
  }
  function setHover(name: string | null): void {
    for (const [n, glow] of Object.entries(glows)) glow.target = n === name ? 1 : 0;
  }
  function updateGlows(dt: number): boolean {
    let busy = false;
    for (const glow of Object.values(glows)) {
      const d = glow.target - glow.g;
      if (Math.abs(d) < 0.002) { if (glow.g !== glow.target) { glow.g = glow.target; busy = true; } else continue; }
      else { glow.g += d * Math.min(1, dt * 12); busy = true; }
      for (const { m, base } of glow.mats) {
        m.emissive.copy(base).lerp(GLOW_COLOR, glow.g * GLOW_AMOUNT);
        m.emissiveIntensity = 1;
      }
    }
    return busy;
  }

  /* -------------------------------------------------------------- screen light */
  for (const s of list) {
    const light = new THREE.RectAreaLight(0xdfe7ff, night ? 3.2 : 0.9, s.worldW, s.worldH);
    light.position.copy(s.centre).addScaledVector(s.normal, 0.003);
    light.lookAt(s.centre.clone().addScaledVector(s.normal, 1));
    scene.add(light);
  }

  /* -------------------------------------------------------------- coffee steam */
  const puffs: THREE.Sprite[] = [];
  const mug = root.getObjectByName('Mug_Coffee');
  const steamFrom = new THREE.Vector3();
  if (mug) {
    new THREE.Box3().setFromObject(mug).getCenter(steamFrom);
    const tex = softDot();
    for (let i = 0; i < 7; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false,
      }));
      sprite.userData.phase = i / 7;
      sprite.renderOrder = 2;
      scene.add(sprite);
      puffs.push(sprite);
    }
  }
  function updateSteam(): boolean {
    const peak = night ? 0.3 : 0.42;
    for (const p of puffs) {
      const ph = p.userData.phase;
      const u = (time / 3.4 + ph) % 1;          // 0 → 1 over a puff's life
      p.position.set(
        steamFrom.x + Math.sin(u * 5 + ph * 11) * 0.014 * u,
        steamFrom.y + 0.004 + u * 0.12,
        steamFrom.z + Math.cos(u * 4 + ph * 7) * 0.008 * u,
      );
      p.scale.setScalar(0.018 + u * 0.05);
      p.material.opacity = Math.sin(Math.PI * u) ** 1.6 * peak;
    }
    return puffs.length > 0;
  }

  /* -------------------------------------------------------------- basketball */
  const ball = root.getObjectByName('Basketball');
  const ballBase = ball?.position.clone();
  const HOP = { height: 0.26, keep: 0.52, first: 0.46, hops: 6 }; // height kept per bounce
  let bounceT = -1;
  let hopIndex = 0;
  function bounce(): void {
    if (!ball || bounceT >= 0) return;
    bounceT = 0;
    hopIndex = 0;
  }
  function updateBall(dt: number): boolean {
    if (!ball || !ballBase || bounceT < 0) return false;
    bounceT += dt;
    // Find which hop we are in: each is shorter and lower than the last.
    let t = bounceT;
    let n = 0;
    let dur = HOP.first;
    while (n < HOP.hops && t > dur) { t -= dur; n++; dur = HOP.first * Math.sqrt(HOP.keep) ** n; }
    if (n !== hopIndex) {
      playSound('bounce', 0.9 * HOP.keep ** (hopIndex * 0.8));
      hopIndex = n;
    }
    if (n >= HOP.hops) {
      ball.position.copy(ballBase);
      bounceT = -1;
      return true;
    }
    const h = HOP.height * HOP.keep ** n;
    const u = t / dur;
    ball.position.y = ballBase.y + 4 * h * u * (1 - u);
    ball.rotation.x += dt * 5 * HOP.keep ** n;
    return true;
  }

  /* -------------------------------------------------------------- laptop keys */
  const keys = root.getObjectByName('Laptop_Keys');
  const keyPos = keys instanceof THREE.Mesh
    ? (keys.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute
    : undefined;
  const keyCount = keyPos ? Math.floor(keyPos.count / VERTS_PER_KEY) : 0;
  const down = new Map<number, number>(); // key index -> seconds left pressed
  function shiftKey(k: number, dy: number): void {
    if (!keyPos) return;
    for (let i = k * VERTS_PER_KEY; i < (k + 1) * VERTS_PER_KEY; i++) keyPos.setY(i, keyPos.getY(i) + dy);
    keyPos.needsUpdate = true;
  }
  function pressKey(): void {
    if (!keyCount) return;
    const k = Math.floor(Math.random() * keyCount);
    if (down.has(k)) return;
    shiftKey(k, -KEY_TRAVEL);
    down.set(k, 0.09);
  }
  function updateKeys(dt: number): boolean {
    if (!down.size) return false;
    for (const [k, left] of down) {
      if (left - dt <= 0) { shiftKey(k, KEY_TRAVEL); down.delete(k); } else down.set(k, left - dt);
    }
    return true;
  }

  return {
    ball,
    setHover,
    bounce,
    pressKey,
    update(dt, { roomVisible }) {
      time += dt;
      let busy = updateGlows(dt);
      busy = updateBall(dt) || busy;
      busy = updateKeys(dt) || busy;
      if (roomVisible) busy = updateSteam() || busy;
      return busy;
    },
  };
}

function softDot(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return new THREE.CanvasTexture(c);
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
