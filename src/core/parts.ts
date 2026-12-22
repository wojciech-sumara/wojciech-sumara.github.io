import * as THREE from 'three';
import { uvVertex } from './glsl/common';
import { ringsFragment } from './glsl/rings';
import { heartFragment, irisFragment, shellFragment, sphereVertex } from './glsl/eye';
import { gyroFragment, gyroVertex, particlesFragment, particlesVertex } from './glsl/fx';

type U<T> = { value: T };

/** Uniform objects shared by every material, updated once per frame. */
export interface SharedUniforms {
  [name: string]: U<unknown>;
  uTime: U<number>;
  uPulse: U<number>;
  /** Progress 0..1 of the two pulse waves; outside that range a wave is hidden. */
  uWave1: U<number>;
  uWave2: U<number>;
  uIntro: U<number>;
  uSpin: U<number>;
  uFocus: U<number>;
  uPixelRatio: U<number>;
  uColor: U<THREE.Color>;
  uHot: U<THREE.Color>;
  uAccent: U<THREE.Color>;
}

/** Outer radius of the flat HUD dial, in world units (the eye has radius 1). */
export const HUD_RADIUS = 3.3;

function holo(
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, U<unknown>>,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function createRings(u: SharedUniforms): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(HUD_RADIUS * 2, HUD_RADIUS * 2);
  return new THREE.Mesh(geo, holo(uvVertex, ringsFragment, u));
}

/** The part that turns toward the cursor: shell + iris + bright heart. */
export function createEye(u: SharedUniforms): THREE.Group {
  const eye = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), holo(sphereVertex, shellFragment, u));
  // Only the front patch (+z) is needed for the iris.
  const cap = Math.PI / 2 - 0.9;
  const irisGeo = new THREE.SphereGeometry(1.004, 96, 96, cap, 1.8, cap, 1.8);
  const iris = new THREE.Mesh(irisGeo, holo(sphereVertex, irisFragment, u));
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.24, 48, 32), holo(sphereVertex, heartFragment, u));
  eye.add(shell, heart, iris);
  return eye;
}

interface GyroSpec {
  radius: number;
  tilt: [number, number, number];
  dashes: number;
  gap: number;
  strength: number;
  speed: number;
  /** drawn in the accent colour (gold) */
  gold?: boolean;
}

const GYROS: GyroSpec[] = [
  { radius: 1.27, tilt: [1.15, 0.35, 0], dashes: 36, gap: 0.35, strength: 0.75, speed: 0.1 },
  { radius: 1.42, tilt: [-0.95, 0.85, 0.3], dashes: 6, gap: 0.2, strength: 1.2, speed: -0.06, gold: true },
  { radius: 1.17, tilt: [0.25, -1.2, 0], dashes: 90, gap: 0.55, strength: 0.45, speed: 0.045 },
];

/** Tilted orbit rings. They never follow the cursor, they only pulse and drift. */
export function createGyros(u: SharedUniforms): THREE.Group {
  const group = new THREE.Group();
  for (const g of GYROS) {
    const holder = new THREE.Group();
    holder.rotation.set(...g.tilt);
    const mat = holo(gyroVertex, gyroFragment, {
      ...u,
      uDashes: { value: g.dashes },
      uGap: { value: g.gap },
      uStrength: { value: g.strength },
      // the shared accent uniform: it follows the core's dimming and the red team mode like everything else
      ...(g.gold ? { uColor: u.uAccent } : {}),
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(g.radius, 0.0045, 6, 360), mat);
    ring.userData.speed = g.speed;
    holder.add(ring);
    group.add(holder);
  }
  return group;
}

export function createParticles(u: SharedUniforms, count = 900): THREE.Points {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const dir = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    dir.set(gauss(), gauss(), gauss()).normalize();
    const radius = 1.55 + Math.pow(Math.random(), 1.6) * 2.1;
    positions[i * 3] = dir.x * radius;
    positions[i * 3 + 1] = dir.y * radius;
    positions[i * 3 + 2] = dir.z * radius * 0.55;
    seeds[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  return new THREE.Points(geo, holo(particlesVertex, particlesFragment, { ...u, uSize: { value: 38 } }));
}

function gauss(): number {
  // Box-Muller: uniform direction when used for x, y and z
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}
