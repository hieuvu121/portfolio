import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from './config';
import { initScreens } from './screens';
import { initWindows, fitWindows } from './windows';
import { playSound } from './sound';
import { createEffects } from './effects';
import { initNotes } from './notes';
import { initDesktop } from './apps/finder';
import { must } from './html';
import type { Effects } from './effects';
import type { ScreenInfo, ScreenMap } from './types';
import { emit } from './events';
import type { OpenAppDetail } from './events';
import './style.css';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => must<T>(s);
const app = $('#app');
const promptEl = $('#prompt');
const promptText = $('#prompt-text');
const backBtn = $('#back');
const muteBtn = $('#mute');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PROMPT = 'Click a screen to begin';

// Night from 7pm to 6am local time (or force it with ?time=night / ?time=day).
const forced = new URLSearchParams(location.search).get('time');
const hour = new Date().getHours();
const night = forced ? forced === 'night' : hour >= 19 || hour < 6;
app.classList.toggle('night', night);

function showError(message: string, err?: unknown): void {
  promptText.textContent = message;
  promptEl.classList.add('error');
  $('#cursor')?.remove();
  if (err) console.error(err);
}

initScreens();
initDesktop();
initWindows();
initNotes();
start();

interface Tween {
  t: number;
  to: 'wide' | 'zoomed';
  dur: number;
  fromP: THREE.Vector3;
  fromL: THREE.Vector3;
}

function start(): void {
  /* ------------------------------------------------------------------ renderers
   * Two layers: the CSS3D layer (real HTML screens) sits underneath, the WebGL
   * canvas sits on top. Each screen in the model is drawn as a transparent
   * "hole", so the HTML shows through exactly there, and anything in front of
   * a screen still covers it. */
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('#gl'), antialias: true, alpha: true });
  } catch (err) {
    showError('This browser has WebGL turned off, so the 3D scene cannot be shown.', err);
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = CONFIG.lights.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const cssRenderer = new CSS3DRenderer();
  cssRenderer.domElement.className = 'css-layer';
  app.prepend(cssRenderer.domElement);
  // When the camera has finished zooming in, the screen faces it head-on. The HTML
  // then moves here and is drawn with a plain 2D transform on whole pixels, because
  // browsers resample 3D-transformed layers and that makes the text look soft.
  const flatLayer = document.createElement('div');
  flatLayer.className = 'flat-layer';
  cssRenderer.domElement.after(flatLayer);

  const scene = new THREE.Scene();
  const cssScene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.02, 100);
  // The model is in metres, so a screen is ~0.0003 of a CSS pixel per pixel. Browsers
  // lose precision on transforms that tiny and the HTML drifts off its cut-out (most
  // visibly on the tilted laptop lid). The CSS layer therefore runs in a world scaled
  // up by CSS_SCALE, with its own camera that mirrors the real one.
  const CSS_SCALE = 1000;
  const cssCamera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.02 * CSS_SCALE, 100 * CSS_SCALE);

  /* ------------------------------------------------------------------ lighting */
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const dim = night ? CONFIG.lights.night : 1;
  scene.environmentIntensity = CONFIG.lights.environment * dim;
  scene.add(new THREE.HemisphereLight(0xffffff, night ? 0x5a6478 : 0xa7b2a5, CONFIG.lights.hemisphere * dim));
  const key = new THREE.DirectionalLight(night ? 0xc9d4ff : 0xfff4e6, CONFIG.lights.key * dim);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  const fill = new THREE.DirectionalLight(0xe8f0ff, CONFIG.lights.fill * dim);
  scene.add(key, key.target, fill, fill.target);

  /* ------------------------------------------------------------------ state */
  const screens: ScreenMap = {};
  const wideTarget = new THREE.Vector3();
  let wideRadius = 1.4;
  let ready = false;
  let state: 'wide' | 'zoomed' = 'wide';
  let current: ScreenInfo | null = null;  // the screen we are zoomed into
  let tween: Tween | null = null;
  let dirty = true;
  let effects: Effects | null = null;
  let W = 1;
  let H = 1;
  const look = new THREE.Vector3();
  const sway = { x: 0, y: 0, tx: 0, ty: 0 };
  const UP = new THREE.Vector3(0, 1, 0);
  const wideDir = new THREE.Vector3().fromArray(CONFIG.camera.direction).normalize();
  const wideRight = new THREE.Vector3().crossVectors(wideDir.clone().negate(), UP).normalize();

  /* ------------------------------------------------------------------ model */
  const draco = new DRACOLoader().setDecoderPath(`${import.meta.env.BASE_URL}draco/`);
  const loader = new GLTFLoader().setDRACOLoader(draco);
  loader.load(
    CONFIG.modelUrl,
    (gltf) => {
      draco.dispose();
      onModel(gltf.scene);
    },
    (e) => {
      if (e.total) promptText.textContent = `Loading ${Math.round((e.loaded / e.total) * 100)}%`;
    },
    (err) => showError(`Couldn't load the 3D scene (${CONFIG.modelUrl}).`, err),
  );

  function onModel(root: THREE.Object3D): void {
    // Lights and cameras exported from Blender are not used: the lights above are.
    const strip: THREE.Object3D[] = [];
    root.traverse((o) => {
      if (o instanceof THREE.Light || o instanceof THREE.Camera) strip.push(o);
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    strip.forEach((o) => o.removeFromParent());

    // The floor only catches shadows; the CSS gradient is the visible background.
    const floor = root.getObjectByName('Floor');
    floor?.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.material = new THREE.ShadowMaterial({ opacity: CONFIG.shadowOpacity });
      o.castShadow = false;
    });

    scene.add(root);
    root.updateMatrixWorld(true);

    // Frame everything except the floor.
    const box = new THREE.Box3();
    root.children.forEach((c) => { if (c !== floor) box.expandByObject(c); });
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    wideTarget.copy(sphere.center);
    wideRadius = sphere.radius * CONFIG.camera.fit;

    // Key light from front-left above, shadow camera sized to the scene.
    key.position.copy(sphere.center).add(new THREE.Vector3(-2.4, 4.5, 2.2).setLength(sphere.radius * 4));
    key.target.position.copy(sphere.center);
    Object.assign(key.shadow.camera, {
      left: -sphere.radius * 1.2, right: sphere.radius * 1.2,
      top: sphere.radius * 1.2, bottom: -sphere.radius * 1.2,
      near: 0.1, far: sphere.radius * 8,
    });
    key.shadow.camera.updateProjectionMatrix();
    fill.position.copy(sphere.center).add(new THREE.Vector3(3, 2.2, 2.5));
    fill.target.position.copy(sphere.center);
    addContactShadow(box);

    // Put each HTML screen exactly on its plane in the model.
    const hole = new THREE.MeshBasicMaterial({
      color: 0x000000, opacity: 0, blending: THREE.NoBlending, toneMapped: false,
    });
    for (const [name, cfg] of Object.entries(CONFIG.screens)) {
      const node = root.getObjectByName(name);
      const el = document.querySelector<HTMLElement>(cfg.element);
      const found = node instanceof THREE.Mesh ? node : node?.getObjectByProperty('isMesh', true);
      if (!el || !(found instanceof THREE.Mesh)) {
        console.warn(`Screen "${name}" was not found in the model. Check the object name in Blender.`);
        continue;
      }
      const mesh: THREE.Mesh = found;
      mesh.material = hole;
      mesh.castShadow = false;
      mesh.receiveShadow = false;

      mesh.geometry.computeBoundingBox();
      const bounds = mesh.geometry.boundingBox ?? new THREE.Box3();
      const size = bounds.getSize(new THREE.Vector3());
      const centre = bounds.getCenter(new THREE.Vector3());
      const pos = new THREE.Vector3();
      const quat = new THREE.Quaternion();
      const scl = new THREE.Vector3();
      mesh.matrixWorld.decompose(pos, quat, scl);
      const worldW = size.x * scl.x;
      const worldH = size.y * scl.y;
      if (size.z > Math.min(size.x, size.y) * 0.05) {
        console.warn(`"${name}" should be a flat plane facing the viewer (Blender: facing -Y).`);
      }
      if (Math.abs(worldW / worldH - cfg.width / cfg.height) > 0.02) {
        console.warn(`"${name}" is ${(worldW / worldH).toFixed(3)}:1 in the model but ${cfg.width}x${cfg.height} in config.ts.`);
      }

      // The 3D transform goes on a holder, so the screen itself can move out to the
      // flat layer and back (see flatten / unflatten).
      const holder = document.createElement('div');
      holder.style.width = `${cfg.width}px`;
      holder.style.height = `${cfg.height}px`;
      el.before(holder);
      holder.append(el);
      const obj = new CSS3DObject(holder);
      el.style.pointerEvents = 'none';
      const worldCentre = mesh.localToWorld(centre.clone());
      obj.position.copy(worldCentre).multiplyScalar(CSS_SCALE);
      obj.quaternion.copy(quat);
      obj.scale.setScalar((worldW / cfg.width) * CSS_SCALE);
      cssScene.add(obj);

      let device: THREE.Object3D = mesh; // the top-level object (e.g. "Monitor") that a click selects
      while (device.parent && device.parent !== root) device = device.parent;
      screens[name] = {
        name, el, holder, worldW, worldH, hint: cfg.hint, device, cssWidth: cfg.width,
        right: new THREE.Vector3(1, 0, 0).applyQuaternion(quat),
        up: new THREE.Vector3(0, 1, 0).applyQuaternion(quat),
        centre: worldCentre,
        normal: new THREE.Vector3(0, 0, 1).applyQuaternion(quat),
      };
    }

    effects = createEffects({ scene, root, screens, night });

    layout();
    widePose(camera.position, look);
    ready = true;
    promptText.textContent = PROMPT;
    dirty = true;
  }

  function addContactShadow(box: THREE.Box3): void {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    if (!g) return;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(size.x * 1.4, size.z * 1.3),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true,
        opacity: 0.18, depthWrite: false, toneMapped: false,
      }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(centre.x, box.min.y + 0.002, centre.z);
    scene.add(blob);
  }

  /* ------------------------------------------------------------------ camera */
  function layout(): void {
    W = Math.max(1, app.clientWidth);
    H = Math.max(1, app.clientHeight);
    renderer.setSize(W, H, false);
    cssRenderer.setSize(W, H);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    cssCamera.aspect = W / H;
    cssCamera.updateProjectionMatrix();
    dirty = true;
  }
  function wideDistance(): number {
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const hHalf = Math.atan(Math.tan(half) * camera.aspect);
    return Math.max(wideRadius / Math.sin(half), wideRadius / Math.sin(hHalf));
  }
  function zoomDistance(s: ScreenInfo): number {
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const f = CONFIG.camera.zoomFill;
    const viewH = Math.max(s.worldH / f, s.worldW / f / camera.aspect);
    return viewH / 2 / tv;
  }
  function widePose(p: THREE.Vector3, l: THREE.Vector3): void {
    const [sx, sy] = CONFIG.camera.sway;
    l.copy(wideTarget);
    p.copy(wideTarget)
      .addScaledVector(wideDir, wideDistance())
      .addScaledVector(wideRight, sway.x * sx)
      .addScaledVector(UP, sway.y * sy);
  }
  function zoomPose(s: ScreenInfo, p: THREE.Vector3, l: THREE.Vector3): void {
    l.copy(s.centre);
    p.copy(s.centre).addScaledVector(s.normal, zoomDistance(s));
  }
  const ease = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

  // App to open once the camera arrives (e.g. Contacts after a "Get in touch" link).
  let openOnArrival: OpenAppDetail | null = null;

  function open(name: string, appName?: string): void {
    const s = screens[name];
    if (!ready || !s || tween) return;
    if (state === 'zoomed' && current === s) {
      if (appName) emit('open-app', { screen: s.el.id, app: appName });
      return;
    }
    if (state === 'zoomed' && current) leaveScreen(current); // fly straight across
    playSound('click');
    openOnArrival = appName ? { screen: s.el.id, app: appName } : null;
    current = s;
    backBtn.hidden = true;
    effects?.setHover(null);
    s.el.classList.add('awake');
    tween = { t: 0, to: 'zoomed', dur: reduceMotion ? 0.001 : CONFIG.camera.zoomSeconds, fromP: camera.position.clone(), fromL: look.clone() };
    promptEl.classList.add('gone');
    app.classList.remove('hot');
    dirty = true;
  }
  const corner = new THREE.Vector3();
  function toScreen(v: THREE.Vector3): { x: number; y: number } {
    corner.copy(v).project(camera);
    return { x: (corner.x + 1) / 2 * W, y: (1 - corner.y) / 2 * H };
  }
  function flatten(s: ScreenInfo): void {
    camera.updateMatrixWorld();
    const tl = toScreen(s.centre.clone().addScaledVector(s.right, -s.worldW / 2).addScaledVector(s.up, s.worldH / 2));
    const tr = toScreen(s.centre.clone().addScaledVector(s.right, s.worldW / 2).addScaledVector(s.up, s.worldH / 2));
    const scale = Math.hypot(tr.x - tl.x, tr.y - tl.y) / s.cssWidth;
    s.el.classList.add('flat');
    s.el.style.transform = `translate(${Math.round(tl.x)}px, ${Math.round(tl.y)}px) scale(${scale})`;
    if (s.el.parentNode !== flatLayer) flatLayer.append(s.el);
  }
  function unflatten(s: ScreenInfo): void {
    if (s.el.parentNode === s.holder) return;
    if (s.el.classList.contains('full')) {
      fitWindows(s.el, false);
      s.el.classList.remove('full');
      s.el.style.width = '';
      s.el.style.height = '';
      app.classList.remove('fs', 'fs-wide');
    }
    s.el.classList.remove('flat');
    s.el.style.transform = '';
    s.holder.append(s.el);
  }

  /* Phones and narrow windows: a 16:9 screen would only fill a thin band of a tall
   * viewport, with the desk and keyboard filling the rest. There the screen instead
   * takes the whole viewport below the buttons, and its desktop is resized to match,
   * so it reads like the desktop version at a phone's size. */
  // Short side of the phone desktop in the screen's own CSS px: smaller = bigger text.
  const VIRTUAL_MIN = { tall: 540, wide: 480 };
  const compact = (): boolean => W < 900 || H < 560 || W < H;
  const safeProbe = document.createElement('div');
  safeProbe.className = 'safe-probe';
  document.body.append(safeProbe);
  function fullscreen(s: ScreenInfo, animate: boolean): void {
    // Tall: the screen sits below the buttons. Wide (a phone on its side): there is no
    // height to spare, so the buttons move to the bottom corners beside the dock.
    const wide = W > H;
    app.classList.add('fs');
    app.classList.toggle('fs-wide', wide);
    const safe = getComputedStyle(safeProbe);
    const sl = parseFloat(safe.paddingLeft) || 0;
    const sr = parseFloat(safe.paddingRight) || 0;
    const top = wide ? parseFloat(safe.paddingTop) || 0 : Math.round(muteBtn.offsetTop + muteBtn.offsetHeight + 10);
    const bottom = wide ? 0 : parseFloat(safe.paddingBottom) || 0;
    const availW = Math.max(1, W - sl - sr);
    const availH = Math.max(1, H - top - bottom);
    const k = Math.min(1, Math.min(availW, availH) / VIRTUAL_MIN[wide ? 'wide' : 'tall']);
    const vw = `${Math.round(availW / k)}px`;
    const vh = `${Math.round(availH / k)}px`;
    if (s.el.parentNode !== flatLayer) flatLayer.append(s.el);
    s.el.classList.add('flat', 'full');
    s.el.style.transform = `translate(${sl}px, ${top}px) scale(${k})`;
    if (s.el.style.width !== vw || s.el.style.height !== vh) {
      fitWindows(s.el, false);
      s.el.style.width = vw;
      s.el.style.height = vh;
      fitWindows(s.el, true);
    }
    if (animate && !reduceMotion) {
      s.el.animate([{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: 280, easing: 'cubic-bezier(.2, .8, .3, 1)' });
    }
  }
  function place(s: ScreenInfo, arriving = false): void {
    if (compact()) fullscreen(s, arriving);
    else {
      if (s.el.classList.contains('full')) unflatten(s);
      flatten(s);
    }
  }

  function leaveScreen(s: ScreenInfo): void {
    unflatten(s);
    s.el.classList.remove('awake');
    s.el.style.pointerEvents = 'none';
    emit('screenchange', { name: s.name, zoomed: false });
  }

  function close(): void {
    if (state !== 'zoomed' || tween || !current) return;
    playSound('click');
    leaveScreen(current);
    backBtn.hidden = true;
    tween = { t: 0, to: 'wide', dur: reduceMotion ? 0.001 : CONFIG.camera.zoomSeconds * 0.87, fromP: camera.position.clone(), fromL: look.clone() };
    dirty = true;
  }

  /* ------------------------------------------------------------------ input */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function aim(e: MouseEvent): void {
    const r = app.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
  }
  function pickBall(e: MouseEvent): boolean {
    if (!effects?.ball) return false;
    aim(e);
    return raycaster.intersectObject(effects.ball, true).length > 0;
  }
  function pick(e: MouseEvent): string | null {
    const devices = Object.values(screens).map((s) => s.device);
    if (!devices.length) return null;
    aim(e);
    const hit = raycaster.intersectObjects(devices, true)[0];
    if (!hit) return null;
    return Object.values(screens).find((s) => {
      let o: THREE.Object3D | null = hit.object;
      while (o && o !== s.device) o = o.parent;
      return o === s.device;
    })?.name ?? null;
  }

  let hovered: string | null = null;
  app.addEventListener('pointermove', (e) => {
    if (!reduceMotion) {
      sway.tx = (e.clientX / W - 0.5) * 2;
      sway.ty = -(e.clientY / H - 0.5) * 2;
    }
    if (!ready || state !== 'wide' || tween) return;
    const h = pick(e);
    app.classList.toggle('hot', !!h || pickBall(e));
    if (h !== hovered) {
      hovered = h;
      effects?.setHover(h);
      promptText.textContent = h ? screens[h].hint : PROMPT;
    }
  });
  app.addEventListener('pointerleave', () => {
    sway.tx = 0;
    sway.ty = 0;
    hovered = null;
    effects?.setHover(null);
  });
  app.addEventListener('click', (e) => {
    if (!ready || state !== 'wide' || tween || (e.target as Element).closest('button')) return;
    const h = pick(e);
    if (h) open(h);
    else if (pickBall(e)) effects?.bounce();
  });
  window.addEventListener('laptop-key', () => effects?.pressKey());
  window.addEventListener('goto-screen', (e) => open(e.detail.name, e.detail.app));
  backBtn.addEventListener('click', (e) => { e.stopPropagation(); close(); });
  document.querySelectorAll<HTMLElement>('[data-go]').forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    if (b.dataset.go) open(b.dataset.go);
  }));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && state === 'wide' && !(e.target as Element).closest('button, a')) open(CONFIG.enterOpens);
  });
  new ResizeObserver(layout).observe(app);
  layout();

  /* ------------------------------------------------------------------ loop
   * Renders only while something moves. The camera (tween, mouse sway, resize) needs
   * both layers redrawn; room effects (steam, glow, ball, keys) only the 3D one. */
  const tp = new THREE.Vector3();
  const tl = new THREE.Vector3();
  let last = 0;
  renderer.setAnimationLoop((ts: number) => {
    const raw = last ? (ts - last) / 1000 : 0.016;
    last = ts;
    if (!ready) return;
    const dx = sway.tx - sway.x;
    const dy = sway.ty - sway.y;
    const swaying = Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4;
    const cameraMoving = !!tween || dirty || (state === 'wide' && swaying);
    const roomBusy = !!effects?.update(Math.min(0.1, raw), { roomVisible: state === 'wide' || !!tween });
    if (!cameraMoving && !roomBusy) return;
    sway.x += dx * 0.06;
    sway.y += dy * 0.06;

    if (tween) {
      tween.t = Math.min(1, tween.t + Math.min(0.25, raw) / tween.dur);
      if (tween.to === 'zoomed' && current) zoomPose(current, tp, tl);
      else widePose(tp, tl);
      const k = ease(tween.t);
      camera.position.lerpVectors(tween.fromP, tp, k);
      look.lerpVectors(tween.fromL, tl, k);
      if (tween.t >= 1) {
        state = tween.to;
        tween = null;
        if (state === 'zoomed' && current) {
          current.el.style.pointerEvents = 'auto';
          place(current, true);
          backBtn.hidden = false;
          emit('screenchange', { name: current.name, zoomed: true });
          if (openOnArrival) emit('open-app', openOnArrival);
          openOnArrival = null;
        } else {
          current = null;
          hovered = null;
          promptText.textContent = PROMPT;
          promptEl.classList.remove('gone');
        }
      }
    } else if (state === 'wide') {
      widePose(camera.position, look);
    } else if (current) {
      zoomPose(current, camera.position, look);
    }

    camera.lookAt(look);
    camera.updateMatrixWorld();
    cssCamera.position.copy(camera.position).multiplyScalar(CSS_SCALE);
    cssCamera.quaternion.copy(camera.quaternion);
    renderer.render(scene, camera);
    if (cameraMoving) {
      cssRenderer.render(cssScene, cssCamera);
      if (state === 'zoomed' && !tween && current) place(current); // keeps it aligned after a resize
    }
    dirty = false;
  });
}
