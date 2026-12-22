import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CoreActivation, TIMES } from './activation';
import { HUD_RADIUS, createEye, createGyros, createParticles, createRings, type SharedUniforms } from './parts';
import { corePlace } from './place';
import { ARRIVE } from './timing';

/** Everything worth tuning by hand lives here. */
export const CORE_CONFIG = {
  /** Seconds between two heartbeats (keep --pulse in base.css equal). */
  pulseEvery: 5,
  /** How long one pulse wave travels outwards, in seconds. */
  waveDuration: 2.8,
  /** Slow drift of HUD arcs and orbit rings. 0 = only pulsing, no rotation. */
  spin: 1,
  /** After this long without pointer movement the eye calmly looks around. */
  idleAfterMs: 3500,
  /** How fast the eye turns toward the cursor (higher = snappier). */
  turnSpeed: 5,
  /** Distance of the invisible plane the eye focuses on. */
  lookPlaneZ: 3.2,
  bloom: { strength: 0.75, radius: 0.3, threshold: 0.12 },
  /** Standby (before "Activate core"): how far the core's own boot animation runs (0..1), and how bright it is. */
  standby: { intro: 0.32, light: 0.72 },
  /**
   * The core pulses as it speaks: its light follows the voice's loudness (gain, at most cap: about the heartbeat's
   * own peak, louder and the pupil burns out into a white blot), quickly up and slower down (attack, release, s),
   * and a syllable clearly louder than the moment before sends a ripple through the dial (ripple: its duration, s;
   * gap: at least this long between two, s).
   */
  voicePulse: { gain: 0.5, cap: 1.3, attack: 0.03, release: 0.14, ripple: 0.8, gap: 0.75 },
  /**
   * Rendering resolution. Starts at min(screen pixel ratio, maxPixelRatio) and steps down
   * by 0.25 (not below minPixelRatio) while frames come late, so the motion stays smooth
   * on laptops with high-DPI screens and integrated graphics.
   */
  quality: { maxPixelRatio: 1.5, minPixelRatio: 0.75 },
  colors: { primary: '#4fd6ff', hot: '#e8fcff', accent: '#ffb347' },
  /** Colours of the hidden "red team" mode (terminal command: redteam). */
  redTeam: { primary: '#ff4d5e', hot: '#ffe9ec', accent: '#ffd166' },
  background: '#02070c',
};

export interface TrackInfo {
  /** Where the eye looks, in degrees. */
  azimuth: number;
  elevation: number;
  mode: 'track' | 'idle';
  bpm: number;
}

export interface HoloCoreOptions {
  canvas: HTMLCanvasElement;
  /** its WebGL 2 context, already made on the canvas (src/core/context.ts); three.js makes one itself without it */
  context?: WebGL2RenderingContext;
  onTrack?: (info: TrackInfo) => void;
  /** Starts in standby (the tower of rings, no eye, core/activation.ts) until activate(); otherwise the full core. */
  standby?: boolean;
  /** With standby: the tower's layers fly in only on assemble() (when the boot sequence uncovers the page). */
  assembleLater?: boolean;
}

export class HoloCore {
  private readonly canvas: HTMLCanvasElement;
  private readonly onTrack?: (info: TrackInfo) => void;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private readonly dial: THREE.Mesh;
  private readonly eye: THREE.Group;
  private readonly gyros: THREE.Group;
  private readonly u: SharedUniforms;
  private readonly reducedMotion: boolean;

  private readonly raycaster = new THREE.Raycaster();
  private readonly lookPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -CORE_CONFIG.lookPlaneZ);
  private readonly target = new THREE.Vector3(0, 0, CORE_CONFIG.lookPlaneZ);
  private readonly aim = new THREE.Object3D();
  private readonly forward = new THREE.Vector3();
  private readonly pointer = new THREE.Vector2();
  private readonly prevPointer = new THREE.Vector2();

  private pixelRatio: number;
  /** Adaptive resolution state (see watchQuality). */
  private readonly quality = { frames: 0, slow: 0, sum: 0, bad: 0, after: 0, lastMean: 0, prevRatio: 0, done: false };
  private lastMove = -Infinity;
  /** performance.now() at which the first heartbeat started (used to sync CSS pulses). */
  readonly t0 = performance.now();
  private last = performance.now();
  private raf = 0;
  private running = false;
  private visible = true;
  private lastEmit = 0;
  /** The core's colours before the standby dims them (setTeam changes these). */
  private readonly palette: THREE.Color[];
  /** A running colour change (see setTeam). */
  private fade: { from: THREE.Color[]; to: THREE.Color[]; start: number } | null = null;
  /** The standby tower and the activation in 3D. */
  private readonly activation: CoreActivation;
  /** Powered on (activated) or in standby; changedAt: when that changed (ms); from: the power at that moment, 0..1. */
  private readonly power = { on: true, changedAt: -Infinity, from: 1 };
  /** The voice line's loudness (see setVoice) and how the core follows it. */
  private readonly voice = { level: () => 0, env: 0, slow: 0, ripple: -Infinity };
  private readonly disposers: Array<() => void> = [];

  constructor({ canvas, context, onTrack, standby = false, assembleLater = false }: HoloCoreOptions) {
    this.canvas = canvas;
    this.onTrack = onTrack;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({ canvas, context, antialias: false, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, CORE_CONFIG.quality.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    // Not setClearColor(): with RenderPass the clear color ends up sRGB-encoded twice
    // (background renders ~#162F3E instead of #02070C). scene.background is converted correctly.
    this.scene.background = new THREE.Color(CORE_CONFIG.background);

    const c = CORE_CONFIG.colors;
    this.u = {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uWave1: { value: -1 },
      uWave2: { value: -1 },
      uIntro: { value: 0 },
      uSpin: { value: this.reducedMotion ? 0 : CORE_CONFIG.spin },
      uFocus: { value: 0 },
      uPixelRatio: { value: this.renderer.getPixelRatio() },
      uColor: { value: new THREE.Color(c.primary) },
      uHot: { value: new THREE.Color(c.hot) },
      uAccent: { value: new THREE.Color(c.accent) },
    };

    this.palette = [this.u.uColor.value.clone(), this.u.uHot.value.clone(), this.u.uAccent.value.clone()];

    this.dial = createRings(this.u);
    this.scene.add(this.dial);
    this.eye = createEye(this.u);
    this.gyros = createGyros(this.u);
    this.scene.add(this.eye, this.gyros, createParticles(this.u));

    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    // No MSAA and no depth buffer: the shaders anti-alias their own lines and nothing writes depth.
    // (With 4x MSAA an integrated Intel GPU at 150% display scaling missed ~40% of frames: visible judder.)
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, depthBuffer: false });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const b = CORE_CONFIG.bloom;
    this.composer.addPass(new UnrealBloomPass(size.clone(), b.strength, b.radius, b.threshold));
    this.composer.addPass(new OutputPass());

    const { renderer, composer, scene, camera, dial, eye, gyros, u } = this;
    this.activation = new CoreActivation({ renderer, composer, scene, camera, dial, eye, gyros, u }, this.reducedMotion);
    if (standby) {
      Object.assign(this.power, { on: false, from: 0 });
      this.activation.standby(this.t0, assembleLater ? Infinity : this.t0);
    }

    this.bindEvents();
    this.resize();
    // judge smoothness only after the boot animation (shader compilation makes the first frames slow)
    this.quality.after = this.t0 + 2600;
    this.updateRunning();
  }

  /** Resolves once the shaders are compiled and the page draws frames again (core/activation.ts). */
  get warm(): Promise<void> {
    return this.activation.warm;
  }

  /** Powered on: activated (or never in standby). */
  get online(): boolean {
    return this.power.on;
  }

  /**
   * From standby to the full core: the 3D activation (core/activation.ts), the power arriving ARRIVE s later.
   * Returns false when the core is on at once (reduced motion) or was on already.
   */
  activate(): boolean {
    if (this.power.on) return false;
    const now = performance.now();
    Object.assign(this.power, { from: this.powerAt(now), on: true, changedAt: now });
    return this.activation.activate(now);
  }

  /** Back to standby: the activation runs backwards. */
  sleep(): void {
    if (!this.power.on) return;
    const now = performance.now();
    this.activation.release(now);
    Object.assign(this.power, { from: this.powerAt(now), on: false, changedAt: now });
  }

  /** The standby tower's layers fly in now (see the assembleLater option). */
  assemble(): void {
    this.activation.assemble(performance.now());
  }

  /** The loudness of the core's voice now, about 1 while it speaks (0 when silent): the core pulses with it. */
  setVoice(level: () => number): void {
    this.voice.level = level;
  }

  /** Fades the core to the red team colours (true) or back to the normal ones (false). */
  setTeam(red: boolean): void {
    const c = red ? CORE_CONFIG.redTeam : CORE_CONFIG.colors;
    this.fade = {
      from: this.palette.map((color) => color.clone()),
      to: [new THREE.Color(c.primary), new THREE.Color(c.hot), new THREE.Color(c.accent)],
      start: performance.now(),
    };
  }

  dispose(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((fn) => fn());
    this.composer.dispose();
    this.renderer.dispose();
  }

  // ---------------------------------------------------------------- setup

  private listen(target: EventTarget, type: string, handler: EventListener): void {
    target.addEventListener(type, handler, { passive: true });
    this.disposers.push(() => target.removeEventListener(type, handler));
  }

  private bindEvents(): void {
    const onPointer = (e: Event) => {
      const p = e as PointerEvent;
      this.setPointer(p.clientX, p.clientY);
    };
    this.listen(window, 'pointermove', onPointer);
    this.listen(window, 'pointerdown', onPointer);
    this.listen(document.documentElement, 'pointerleave', () => (this.lastMove = -Infinity));
    this.listen(document, 'visibilitychange', () => this.updateRunning());

    const io = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.updateRunning();
    });
    io.observe(this.canvas);
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(this.canvas);
    this.disposers.push(() => io.disconnect(), () => ro.disconnect());
  }

  private setPointer(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.lastMove = performance.now();
  }

  private resize(): void {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.layout(w, h);
  }

  /**
   * Wide screens: core on the right, text on the left.
   * Narrow screens: core in the upper part, text below.
   * Where exactly: core/place.ts (the parts laid over the core follow it too).
   */
  private layout(w: number, h: number): void {
    const place = corePlace(w, h);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = (HUD_RADIUS * (h / 2)) / (tanHalf * place.radius);
    // (in standby and during the activation the camera moves around the core from this distance)
    this.activation.baseDistance = distance;
    this.camera.position.set(0, 0, distance);
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, -place.x, -place.y, w, h);
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- loop

  private updateRunning(): void {
    const shouldRun = this.visible && !document.hidden;
    if (shouldRun && !this.running) {
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else if (!shouldRun && this.running) {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    const frameMs = now - this.last;
    const dt = Math.min(frameMs / 1000, 0.05);
    this.last = now;
    this.watchQuality(now, frameMs);
    this.update((now - this.t0) / 1000, dt, now);
    this.composer.render(dt);
  };

  /**
   * Watches windows of 60 frames. When frames keep coming late (>10% in two windows in a row,
   * or >35% in one), renders at a lower resolution; the change is applied before drawing,
   * so nothing flashes. If the next window is not faster, the browser limits the frame rate
   * (e.g. battery saver), not the GPU: the step is undone and adapting stops for good.
   */
  private watchQuality(now: number, frameMs: number): void {
    const q = this.quality;
    if (q.done || now < q.after || frameMs > 150) return; // ignore one-off hiccups (tab switch, GC)
    q.frames++;
    q.sum += frameMs;
    if (frameMs > 22) q.slow++;
    if (q.frames < 60) return;

    const share = q.slow / q.frames;
    const mean = q.sum / q.frames;
    q.frames = 0;
    q.slow = 0;
    q.sum = 0;

    if (q.lastMean > 0) {
      // first window after a step
      if (share > 0.1 && mean > q.lastMean * 0.9) {
        this.applyPixelRatio(q.prevRatio);
        q.done = true;
        return;
      }
      q.lastMean = 0;
    }

    q.bad = share > 0.1 ? q.bad + 1 : 0;
    const min = CORE_CONFIG.quality.minPixelRatio;
    if ((q.bad >= 2 || share > 0.35) && this.pixelRatio > min) {
      // frame time grows with pixels (ratio²): aim at ~15 ms, stepping by at least 0.25 and at most 1
      const aim = this.pixelRatio * Math.sqrt(15 / mean);
      const next = Math.max(min, Math.min(this.pixelRatio - 0.25, Math.max(this.pixelRatio - 1, aim)));
      q.prevRatio = this.pixelRatio;
      q.lastMean = mean;
      q.bad = 0;
      this.applyPixelRatio(Math.round(next * 20) / 20);
      q.after = now + 400;
    }
  }

  private applyPixelRatio(ratio: number): void {
    this.pixelRatio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.u.uPixelRatio.value = ratio;
  }

  private update(t: number, dt: number, now: number): void {
    const u = this.u;
    u.uTime.value = t;

    if (this.fade) {
      const p = this.reducedMotion ? 1 : THREE.MathUtils.clamp((now - this.fade.start) / 1400, 0, 1);
      const e = p * p * (3 - 2 * p);
      const { from, to } = this.fade;
      this.palette.forEach((col, i) => col.lerpColors(from[i], to[i], e));
      if (p >= 1) this.fade = null;
    }

    // boot sequence
    const k = THREE.MathUtils.clamp((t - 0.15) / 2.2, 0, 1);
    u.uIntro.value = 1 - Math.pow(1 - k, 3);

    // heartbeat ("lub-dub") every CORE_CONFIG.pulseEvery seconds; tb = seconds since this beat began
    const tb = t % CORE_CONFIG.pulseEvery;
    if (this.reducedMotion) {
      u.uPulse.value = 0.35 + 0.1 * Math.sin(t * 0.8);
      u.uWave1.value = -1;
      u.uWave2.value = -1;
    } else {
      u.uPulse.value = bump(tb, 0.45, 0.2) + 0.55 * bump(tb, 0.9, 0.24);
      u.uWave1.value = (tb - 0.35) / CORE_CONFIG.waveDuration;
      u.uWave2.value = (tb - 0.8) / CORE_CONFIG.waveDuration;
    }

    // where the eye looks: the cursor, or a calm look-around when idle
    const idle = now - this.lastMove > CORE_CONFIG.idleAfterMs;
    if (!idle) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      this.raycaster.ray.intersectPlane(this.lookPlane, this.target);
    } else {
      const s = this.reducedMotion ? 0 : 1;
      this.target.set(
        (Math.sin(t * 0.31) * 1.1 + Math.sin(t * 0.17) * 0.5) * s,
        Math.sin(t * 0.23 + 1.3) * 0.7 * s,
        CORE_CONFIG.lookPlaneZ,
      );
    }
    this.aim.lookAt(this.target);
    const turn = 1 - Math.exp(-dt * (idle ? 1.6 : CORE_CONFIG.turnSpeed));
    this.eye.quaternion.slerp(this.aim.quaternion, turn);

    // the pupil narrows while the cursor moves fast
    const speed = this.pointer.distanceTo(this.prevPointer) / Math.max(dt, 1e-3);
    this.prevPointer.copy(this.pointer);
    const focus = idle ? 0 : Math.min(1, speed * 0.25);
    u.uFocus.value += (focus - u.uFocus.value) * (1 - Math.exp(-dt * 6));

    this.applyPower(now, dt);

    // orbit rings drift (only if spin > 0)
    for (const holder of this.gyros.children) {
      const ring = holder.children[0];
      ring.rotation.z += dt * (ring.userData.speed as number) * u.uSpin.value;
    }

    this.activation.frame(now, dt);
    this.emitTrack(now, idle);
  }

  /** 0 = standby, 1 = fully powered, at this moment (ms). */
  private powerAt(now: number): number {
    const { on, from, changedAt } = this.power;
    const s = (now - changedAt) / 1000;
    if (this.reducedMotion) return on ? Math.min(1, s / 0.4) : Math.max(0, 1 - s / 0.4) * from;
    if (!on) return from * Math.max(0, 1 - s / 1.1) ** 2;
    // activation: most of the light with the power surge, the rest as the eye forms
    const eye = THREE.MathUtils.smoothstep(s, TIMES.eye, ARRIVE);
    return from + (1 - from) * (0.6 * THREE.MathUtils.smoothstep(s, 0, 0.5) + 0.4 * eye);
  }

  /**
   * The power of the core: in standby it is dimmer, half booted, its heartbeat weaker and its drift slower. When the
   * power arrives, one big beat and a shock wave running out through the rings. And it pulses as it speaks.
   */
  private applyPower(now: number, dt: number): void {
    const u = this.u;
    const p = this.powerAt(now);
    const S = CORE_CONFIG.standby;
    const light = S.light + (1 - S.light) * p;
    [u.uColor.value, u.uHot.value, u.uAccent.value].forEach((col, i) => col.copy(this.palette[i]).multiplyScalar(light));
    u.uIntro.value = Math.min(u.uIntro.value, S.intro + (1 - S.intro) * p);
    u.uPulse.value *= 0.3 + 0.7 * p;
    u.uSpin.value = this.reducedMotion ? 0 : CORE_CONFIG.spin * (0.2 + 0.8 * p);
    if (this.reducedMotion) return; // no heartbeat waves there either
    const s = (now - this.power.changedAt) / 1000;
    if (this.power.on && s < ARRIVE + 2.5) {
      u.uPulse.value += 1.4 * bump(s, ARRIVE + 0.05, 0.2);
      const wave = (s - ARRIVE + 0.05) / 1.8;
      if (wave > -0.05 && wave < 1.2) u.uWave1.value = wave;
    }
    this.pulseWithVoice(now, dt);
  }

  /** While the core speaks: its light follows the voice (CORE_CONFIG.voicePulse), louder syllables send a ripple. */
  private pulseWithVoice(now: number, dt: number): void {
    const v = this.voice;
    const P = CORE_CONFIG.voicePulse;
    const level = Math.min(2, v.level());
    const tau = level > v.env ? P.attack : P.release;
    v.env += (level - v.env) * (1 - Math.exp(-dt / tau));
    v.slow += (v.env - v.slow) * (1 - Math.exp(-dt / 0.4));
    this.u.uPulse.value += P.gain * Math.min(P.cap, v.env);
    if (v.env > 0.55 && v.env > v.slow + 0.25 && now - v.ripple > P.gap * 1000) v.ripple = now;
    const k = (now - v.ripple) / 1000 / P.ripple;
    if (k <= 1.1) this.u.uWave2.value = k;
  }

  private emitTrack(now: number, idle: boolean): void {
    if (!this.onTrack || now - this.lastEmit < 100) return;
    this.lastEmit = now;
    this.forward.set(0, 0, 1).applyQuaternion(this.eye.quaternion);
    this.onTrack({
      azimuth: THREE.MathUtils.radToDeg(Math.atan2(this.forward.x, this.forward.z)),
      elevation: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(this.forward.y, -1, 1))),
      mode: idle ? 'idle' : 'track',
      bpm: Math.round(60 / CORE_CONFIG.pulseEvery),
    });
  }
}

function bump(x: number, center: number, width: number): number {
  const d = (x - center) / width;
  return Math.exp(-d * d);
}
