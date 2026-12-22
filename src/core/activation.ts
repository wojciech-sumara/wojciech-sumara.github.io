/**
 * The core's standby "tower" and its activation in 3D (HoloCore runs it; the site's own design).
 *
 * Standby, until "Activate core": the camera looks at the core from an oblique angle. The dial is taken apart into
 * layers that stand along the core's axis like floors of a tower, wobbling and turning like a gyroscope, two of
 * them gold. Two twisted streams of particles run along the axis, one from each end, and keep falling into the
 * centre, where the eye will be; there is no eye yet. When the page opens, the layers fly in from deep behind.
 *
 * Activation, in seconds from the click:
 *  0.0     power surge: the streams speed up and brighten, the layers spin up
 *  ~0.7    one by one the layers lock (a flash, they level out), with the lock ticks of the sound
 *  1.75    the particles spiral into the centre ...
 *  1.9     ... the camera flies in to face the core, the layers close up into one flat dial
 *  2.45    the eye forms from the particles
 *  ARRIVE  everything is in place: the flash (HoloCore), the impact of the sound, then the voice
 *
 * Sleep runs it backwards in 1.5 s: the eye breaks up into particles, the dial comes apart, the camera swings out.
 *
 * The full dial (one flat plane drawing every ring) is hidden while seven copies of it, each drawing one band of
 * rings (glsl/rings.ts, ringsLayerFragment), make the tower; closed up they lie exactly on top of each other, so the
 * swap cannot be seen. The camera is moved around the core and given back its place afterwards.
 */
import * as THREE from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { uvVertex } from './glsl/common';
import { DIAL_BANDS, DIAL_GOLD, ringsLayerFragment } from './glsl/rings';
import { HUD_RADIUS, type SharedUniforms } from './parts';
import { ARRIVE, LANDINGS } from './timing';

/** The activation's timetable, in seconds from the click. */
export const TIMES = {
  /** the streams and the layers are at full speed */
  surge: 1.0,
  /** the particles start spiralling into the centre */
  gather: 1.75,
  /** the camera starts flying in to face the core */
  flyIn: 1.9,
  /** the eye starts to form from the particles */
  eye: 2.45,
  /** the camera faces the core */
  faced: 3.05,
  arrive: ARRIVE,
  /** everything is given back to HoloCore */
  end: ARRIVE + 0.35,
};

/** Sleep, in seconds from the click: the eye breaks up, the layers spread (outer first), the camera swings out. */
const RELEASE = { eye: 0.45, end: 1.5 };

/** Standby: how fast the layers turn and the particles flow (the activation speeds both up). */
const STANDBY = { spin: 0.35, flow: 1.6 };

/** The oblique view: angle from the core's axis, around it, roll of the picture, distance factor. */
const VIEW = { theta: 1.18, phi: 0.22, roll: -0.72, dist: 1.8 };

/** Distance between two floors of the tower, in world units (the eye has radius 1). */
const FLOOR = 1.4;

/**
 * The bloom's threshold once the eye is there (HoloCore's: 0.12). The bloom spread the light of the pupil and of the
 * rings around the eye over all of the glass sphere and made it look filled: from 0.2 up only the bright lines glow.
 * The standby tower keeps the lower threshold (it would lose its glow). ease: how fast it changes (s).
 */
const EYE_BLOOM = { threshold: 0.2, ease: 0.5 };

const STREAM_COUNT = 3600;
const TAU = Math.PI * 2;

/** The parts of HoloCore that the activation moves. */
export interface CoreParts {
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dial: THREE.Object3D;
  eye: THREE.Group;
  gyros: THREE.Group;
  u: SharedUniforms;
}

interface Layer {
  mesh: THREE.Mesh;
  uni: { uAmber: { value: number }; uLayerAlpha: { value: number } };
  floor: number;
  tilt: [number, number];
  spin: number;
  /** its turn about the axis (radians), kept from frame to frame */
  angle: number;
  /** activation: the turn at the click, and the whole turn it ends on (so it lies exactly on the dial) */
  from: number;
  to: number;
}

/** Where one layer is in this frame. */
interface Place {
  z: number;
  /** share of its gyroscope wobble */
  wobble: number;
  /** extra tilt while it flies in */
  tumble: number;
  angle: number;
  amber: number;
  alpha: number;
}

export type CoreMode = 'online' | 'standby' | 'activating' | 'releasing';

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const easeOut = (a: number, b: number, x: number) => 1 - (1 - clamp01((x - a) / (b - a))) ** 3;
const easeOutBack = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a)) - 1;
  return 1 + 2.2 * k ** 3 + 1.2 * k ** 2;
};
const bump = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2));

const streamVertex = /* glsl */ `
uniform float uFlow;
uniform float uTime;
uniform float uGather;
uniform float uShow;
uniform float uSize;
uniform float uPixelRatio;
attribute vec4 aData;   // place along its stream 0..1 (1 = the centre), angle, distance from the axis, seed
attribute vec3 aEnd;    // its place in the eye
varying float vAlpha;
varying float vHot;

void main() {
  float seed = aData.w;
  // two streams, one from each end of the tower, both falling into the centre (where the eye will be)
  float side = fract(seed * 13.7) < 0.55 ? -1.0 : 1.0;
  float u = fract(aData.x + uFlow * (0.07 + 0.05 * seed));
  float z = side * mix(side < 0.0 ? 8.5 : 6.5, 0.0, u);
  // they narrow into a waist at the centre and swirl faster there
  float waist = mix(0.12, 1.0, smoothstep(0.0, 3.0, abs(z)));
  float ang = aData.y + z * 0.55 + uFlow * 0.7 + side * u * u * 2.5;
  vec3 stream = vec3(cos(ang) * aData.z * waist, sin(ang) * aData.z * waist, z);

  // into the eye: each particle spirals in, the ones with a higher seed later
  float k = clamp((uGather - seed * 0.45) / 0.55, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 p = mix(stream, aEnd, k);
  float swirl = k * (1.0 - k) * 7.0;
  p.xy = mat2(cos(swirl), -sin(swirl), sin(swirl), cos(swirl)) * p.xy;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // they come in at the far ends, grow brighter as they fall and go out in the centre
  float hot = smoothstep(0.55, 0.95, u);
  float ends = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.9, 1.0, u)) * (1.0 + 1.1 * hot);
  float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + 3.0 * seed) + seed * 50.0);
  vAlpha = uShow * twinkle * mix(ends, 1.0, k);
  vHot = max(k, 0.5 * hot);
  gl_PointSize = uSize * uPixelRatio * (0.45 + seed) / -mv.z;
}
`;

const streamFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uHot;
varying float vAlpha;
varying float vHot;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = 1.0 - smoothstep(0.05, 0.5, d);
  // deeper blue in the stream, white-hot near the centre and in the eye
  vec3 col = mix(mix(uColor, vec3(0.28, 0.5, 1.0), 0.45), uHot, 0.15 + 0.55 * vHot);
  gl_FragColor = vec4(col * a * vAlpha * 1.5, 1.0);
}
`;

function gauss(): number {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

function createStream(u: SharedUniforms): { points: THREE.Points; uni: Record<string, { value: number }> } {
  const data = new Float32Array(STREAM_COUNT * 4);
  const ends = new Float32Array(STREAM_COUNT * 3);
  const dir = new THREE.Vector3();
  for (let i = 0; i < STREAM_COUNT; i++) {
    const strand = i % 3;
    const loose = Math.random() < 0.22; // a sparse cloud around the three strands
    data[i * 4] = Math.random();
    data[i * 4 + 1] = (strand * 2 * Math.PI) / 3 + gauss() * (loose ? 1.2 : 0.28);
    data[i * 4 + 2] = loose ? 0.5 + Math.random() * 1.1 : Math.abs(0.38 + gauss() * 0.13);
    data[i * 4 + 3] = Math.random();
    dir.set(gauss(), gauss(), gauss()).normalize().multiplyScalar(0.25 + 0.75 * Math.cbrt(Math.random()));
    ends.set([dir.x, dir.y, dir.z], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  // the positions are made in the shader; three.js still wants a position attribute (count, bounds)
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAM_COUNT * 3), 3));
  geo.setAttribute('aData', new THREE.BufferAttribute(data, 4));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(ends, 3));
  const uni = { uFlow: { value: 0 }, uGather: { value: 0 }, uShow: { value: 0 }, uSize: { value: 46 } };
  const material = new THREE.ShaderMaterial({
    vertexShader: streamVertex,
    fragmentShader: streamFragment,
    uniforms: { ...u, ...uni },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false; // its real extent comes from the shader
  return { points, uni };
}

export class CoreActivation {
  private readonly layers: Layer[] = [];
  private readonly tower = new THREE.Group();
  private readonly stream: ReturnType<typeof createStream>;
  private readonly bloom: { pass: UnrealBloomPass; plain: number; mix: number } | null;
  private mode: CoreMode = 'online';
  /** when the current mode began (ms) */
  private since = 0;
  /** when the layers start flying in (ms): -Infinity = they are in place, Infinity = not yet (see assemble) */
  private assembleAt = -Infinity;
  private flow = 0;
  /** HoloCore's camera distance (HoloCore.layout sets it). */
  baseDistance = 10;
  /** Resolves once the shaders are compiled (below) and the page draws frames again. */
  readonly warm: Promise<void>;

  /** still: reduced motion (no flight, no flow, no wobble; the changes happen at once). */
  constructor(
    private readonly core: CoreParts,
    private readonly still: boolean,
  ) {
    const pass = core.composer.passes.find((p): p is UnrealBloomPass => p instanceof UnrealBloomPass);
    this.bloom = pass ? { pass, plain: pass.threshold, mix: 0 } : null;
    DIAL_BANDS.forEach((band, i) => {
      const uni = { uAmber: { value: 0 }, uLayerAlpha: { value: 0 } };
      const material = new THREE.ShaderMaterial({
        vertexShader: uvVertex,
        fragmentShader: ringsLayerFragment,
        // the layers are fully revealed: the dial's own boot progress (uIntro) stays with HoloCore
        uniforms: { ...core.u, ...uni, uIntro: { value: 1 }, uBand: { value: new THREE.Vector2(band[0], band[1]) } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(HUD_RADIUS * 2, HUD_RADIUS * 2), material);
      const side = i % 2 ? -1 : 1;
      this.layers.push({
        mesh,
        uni,
        // inner bands nearest the camera, outer ones farthest: in perspective the tower looks like a tube
        floor: (3 - i) * FLOOR,
        // the nearest (inner) layer sways least: seen nearly edge-on it would be a bright line
        tilt: [(i === 0 ? 0.08 : 0.2 + 0.05 * i) * side, (i === 0 ? 0.1 : 0.3 - 0.03 * i) * -side],
        spin: (0.55 + 0.1 * i) * side,
        angle: 0,
        from: 0,
        to: 0,
      });
      this.tower.add(mesh);
    });
    this.stream = createStream(core.u);
    this.tower.add(this.stream.points);
    this.tower.visible = false;
    core.scene.add(this.tower);
    // Compile the shaders soon after the page starts, not when a part first shows (that stalls a frame): the
    // dial is hidden in standby and would compile at the end of the activation, right at the flash. compileAsync
    // lets the browser compile in parallel; everything is visible only while the materials are collected, which
    // happens at once. The scene is drawn into the bloom's render target, not onto the canvas, and that changes
    // the program, so compile with a render target bound too.
    // Without KHR_parallel_shader_compile (Safari) compileAsync resolves at once while the browser still compiles,
    // and its next frame waits for that: on a machine without a graphics card (a test runner) for seconds, the
    // whole page stands still. So "warm" waits for two more frames: the page draws again.
    this.warm = new Promise<void>((resolve) => {
      const compile = () => {
        const { renderer } = core;
        const target = new THREE.WebGLRenderTarget(1, 1);
        const previous = renderer.getRenderTarget();
        const shown = [this.tower.visible, core.dial.visible];
        renderer.setRenderTarget(target);
        this.tower.visible = true;
        core.dial.visible = true;
        const compiled = renderer.compileAsync(core.scene, core.camera).catch(() => undefined);
        this.tower.visible = shown[0];
        core.dial.visible = shown[1];
        renderer.setRenderTarget(previous);
        target.dispose();
        void compiled.then(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(compile, { timeout: 500 });
      else window.setTimeout(compile, 300); // Safari has no requestIdleCallback
    });
  }

  get state(): CoreMode {
    return this.mode;
  }

  /** Standby at once. assembleAt: when the layers fly in (ms); -Infinity: already in place; Infinity: later. */
  standby(now: number, assembleAt = -Infinity): void {
    this.mode = 'standby';
    this.since = now;
    this.assembleAt = this.still ? -Infinity : assembleAt;
    this.show(true);
  }

  /** The layers fly in now (the boot sequence has uncovered the page). */
  assemble(now: number): void {
    if (this.mode === 'standby' && this.assembleAt === Infinity) this.assembleAt = now;
  }

  /** From standby to the full core. Returns false when that happens at once (reduced motion). */
  activate(now: number): boolean {
    if (this.still || this.mode !== 'standby') {
      this.toOnline();
      return false;
    }
    this.mode = 'activating';
    this.since = now;
    this.assembleAt = -Infinity;
    // each layer spins up and settles on a whole turn, so it lies on the dial exactly as the dial draws it
    for (const layer of this.layers) {
      const dir = Math.sign(layer.spin);
      layer.from = layer.angle;
      layer.to = dir * TAU * Math.ceil((dir * layer.angle + 2.5 * Math.abs(layer.spin)) / TAU);
    }
    return true;
  }

  /** From the full core back to standby (sleep). */
  release(now: number): void {
    if (this.still || this.mode !== 'online') {
      this.standby(now);
      return;
    }
    this.mode = 'releasing';
    this.since = now;
    for (const layer of this.layers) layer.angle = 0;
    this.show(true);
  }

  /** Every frame, after HoloCore's own update. */
  frame(now: number, dt: number): void {
    this.eyeBloom(now, dt);
    if (this.mode === 'online') return;
    let s = (now - this.since) / 1000;
    if (this.mode === 'activating' && s >= TIMES.end) {
      this.toOnline();
      return;
    }
    if (this.mode === 'releasing' && s >= RELEASE.end) {
      this.mode = 'standby';
      this.since = now;
      this.assembleAt = -Infinity;
      s = 0;
    }
    // the moving parts follow the clock; with reduced motion they hold one pose
    const time = this.still ? 0 : now / 1000;
    const step = this.still ? 0 : dt;
    if (this.mode === 'activating') this.activating(s, step, time);
    else if (this.mode === 'releasing') this.releasing(s, step, time);
    else this.standing(now, step, time);
  }

  /** The plain core at once: everything given back to HoloCore. */
  private toOnline(): void {
    this.mode = 'online';
    this.show(false);
    this.core.eye.scale.setScalar(1);
    this.core.gyros.scale.setScalar(1);
    const cam = this.core.camera;
    cam.position.set(0, 0, this.baseDistance);
    cam.quaternion.identity();
  }

  /** The bloom's threshold: EYE_BLOOM's while the eye is there, HoloCore's in standby. */
  private eyeBloom(now: number, dt: number): void {
    if (!this.bloom) return;
    const eye = this.mode === 'online' || (this.mode === 'activating' && (now - this.since) / 1000 >= TIMES.arrive);
    const target = eye ? 1 : 0;
    const b = this.bloom;
    b.mix = this.still ? target : b.mix + (target - b.mix) * (1 - Math.exp(-dt / EYE_BLOOM.ease));
    b.pass.threshold = b.plain + (EYE_BLOOM.threshold - b.plain) * b.mix;
  }

  // ---------------------------------------------------------------- the three motions

  private standing(now: number, dt: number, time: number): void {
    const a = (now - this.assembleAt) / 1000; // the flight in (Infinity when the layers are in place)
    this.layers.forEach((layer, i) => {
      layer.angle += dt * layer.spin * STANDBY.spin;
      const from = 0.1 + 0.11 * i;
      const fly = easeOut(from, from + 0.95, a);
      const start = layer.floor - 16 - 3 * i;
      this.placeLayer(i, time, {
        z: start + (layer.floor - start) * fly,
        wobble: 1,
        tumble: (1 - fly) * 1.3,
        angle: layer.angle,
        amber: DIAL_GOLD[i],
        alpha: 1.25 * smooth(from, from + 0.3, a),
      });
    });
    this.flowStream(dt * STANDBY.flow, 0, smooth(0.3, 1.1, a));
    this.placeCamera(1, time);
    this.setEye(0, 0);
  }

  private activating(s: number, dt: number, time: number): void {
    const surge = smooth(0, TIMES.surge, s);
    const turned = smooth(0, TIMES.faced, s);
    this.layers.forEach((layer, i) => {
      // the layers lock one by one with the ticks of the sound (the two inner ones together)
      const lockAt = LANDINGS[Math.max(0, i - 1)];
      const locked = smooth(lockAt - 0.05, lockAt + 0.15, s);
      const merge = smooth(TIMES.flyIn + 0.1 + 0.05 * i, TIMES.faced - 0.1 + 0.04 * i, s);
      const sway = 1 - merge;
      this.placeLayer(i, time, {
        z: layer.floor * sway,
        wobble: (1 - 0.8 * locked) * sway,
        tumble: 0,
        angle: layer.from + (layer.to - layer.from) * turned,
        amber: DIAL_GOLD[i],
        alpha: 1 + 0.25 * sway + 1.4 * bump(s, lockAt + 0.03, 0.07),
      });
    });
    const gather = clamp01((s - TIMES.gather) / (TIMES.arrive - 0.05 - TIMES.gather));
    // the stream stops flowing while it gathers (so each particle keeps a steady path into the eye)
    const show = (1 + 0.4 * surge) * (1 - smooth(TIMES.arrive - 0.2, TIMES.arrive + 0.1, s));
    this.flowStream(dt * STANDBY.flow * (1 + 2 * surge) * (1 - gather), gather, show);
    this.placeCamera(1 - smooth(TIMES.flyIn, TIMES.faced, s), time);
    // the eye forms from the particles; its orbit rings come a moment later
    const arrived = s >= TIMES.arrive;
    this.core.dial.visible = arrived;
    this.tower.visible = !arrived;
    this.setEye(
      s < TIMES.eye ? 0 : easeOutBack(TIMES.eye, TIMES.arrive - 0.05, s),
      easeOut(TIMES.eye + 0.25, TIMES.arrive + 0.25, s),
    );
    for (const holder of this.core.gyros.children) holder.children[0].rotation.z += dt * 2.5 * (1 - smooth(TIMES.eye, TIMES.end, s));
  }

  private releasing(r: number, dt: number, time: number): void {
    this.layers.forEach((layer, i) => {
      const outer = 6 - i;
      const spread = smooth(0.25 + 0.04 * outer, 1.1 + 0.04 * outer, r);
      layer.angle += dt * layer.spin * STANDBY.spin * spread;
      this.placeLayer(i, time, {
        z: layer.floor * spread,
        wobble: spread,
        tumble: 0,
        angle: layer.angle,
        amber: DIAL_GOLD[i],
        alpha: 1 + 0.25 * spread,
      });
    });
    const gather = 1 - smooth(0.05, 1.1, r);
    this.flowStream(dt * STANDBY.flow * (1 - gather), gather, smooth(0, 0.35, r));
    this.placeCamera(smooth(0.15, 1.35, r), time);
    this.setEye(1 - easeOut(0, RELEASE.eye, r), 1 - easeOut(0, RELEASE.eye * 0.8, r));
  }

  // ---------------------------------------------------------------- parts

  private show(tower: boolean): void {
    this.tower.visible = tower;
    this.core.dial.visible = !tower;
  }

  private placeLayer(i: number, time: number, at: Place): void {
    const { mesh, uni, tilt } = this.layers[i];
    mesh.position.z = at.z;
    mesh.rotation.set(
      tilt[0] * Math.sin(time * 0.8 + i * 1.7) * at.wobble + at.tumble,
      tilt[1] * Math.cos(time * 0.6 + i * 2.3) * at.wobble + at.tumble * 0.6,
      at.angle,
    );
    uni.uAmber.value = at.amber;
    uni.uLayerAlpha.value = at.alpha;
  }

  private flowStream(step: number, gather: number, show: number): void {
    this.flow += step;
    this.stream.uni.uFlow.value = this.flow;
    this.stream.uni.uGather.value = gather;
    this.stream.uni.uShow.value = show;
  }

  /** The camera: w = 0 faces the core (HoloCore's own view), w = 1 the oblique view, drifting slowly there. */
  private placeCamera(w: number, time: number): void {
    const theta = VIEW.theta * w;
    const phi = VIEW.phi + 0.12 * Math.sin(time * 0.12);
    const dist = this.baseDistance * (1 + (VIEW.dist - 1) * w);
    const cam = this.core.camera;
    cam.position.set(Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)).multiplyScalar(dist);
    cam.up.set(0, 1, 0);
    cam.lookAt(0, 0, 0);
    cam.rotateZ(VIEW.roll * w);
  }

  /** Size of the eye and of its orbit rings, 0..1 (never quite 0: three.js dislikes a zero scale). */
  private setEye(eye: number, gyros: number): void {
    this.core.eye.scale.setScalar(Math.max(0.001, eye));
    this.core.gyros.scale.setScalar(Math.max(0.001, gyros));
  }
}
