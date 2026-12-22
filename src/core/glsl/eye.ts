import { common } from './common';

/** Shared vertex shader for all spheres of the eye. */
export const sphereVertex = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vLocal;
varying vec3 vWorld;
varying vec2 vUv;
void main() {
  vUv = uv;
  vLocal = position;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vec4 mv = viewMatrix * world;
  vViewPos = mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

/**
 * The eye's sphere as glass: clear inside (what lies behind it shows through), a thin bright rim with the lat/long
 * grid only near it, a faint moving scan line and a soft highlight up and to the left.
 */
export const shellFragment = /* glsl */ `
uniform float uTime;
uniform float uPulse;
uniform float uIntro;
uniform vec3 uColor;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vWorld;
varying vec2 vUv;

float gridLine(float v, float n) {
  float x = v * n;
  float d = abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-4);
  return 1.0 - min(d, 1.0);
}

void main() {
  vec3 n = normalize(vNormalV);
  vec3 v = normalize(-vViewPos);
  float facing = abs(dot(n, v));
  float rim = pow(1.0 - facing, 8.0);
  float light = pow(max(dot(n, normalize(vec3(-0.45, 0.55, 0.7))), 0.0), 60.0);

  float grid = max(gridLine(vUv.x, 28.0), gridLine(vUv.y, 14.0));
  float scanY = mod(uTime * 0.45, 3.2) - 1.6;
  float sd = (vWorld.y - scanY) / 0.06;
  float scan = exp(-sd * sd);

  float c = rim * 1.1 + grid * 0.22 * rim + scan * 0.02 + light * 0.3;
  c *= 0.85 + 0.25 * uPulse;
  gl_FragColor = vec4(uColor * c * uIntro, 1.0);
}
`;

/** Iris painted on the front cap (+z) of the eye. This is what "looks" at the cursor. */
export const irisFragment = /* glsl */ `
${common}
uniform float uTime;
uniform float uPulse;
uniform float uIntro;
uniform float uFocus;
uniform vec3 uColor;
uniform vec3 uHot;
uniform vec3 uAccent;
varying vec3 vLocal;

const float MAX_THETA = 0.74; // angular radius of the iris, radians

void main() {
  vec3 q = normalize(vLocal);
  if (q.z <= 0.0) discard;
  float open = max(uIntro, 0.001);
  float r = acos(clamp(q.z, -1.0, 1.0)) / MAX_THETA / open;
  if (r > 1.05) discard;

  float fw = fwidth(r);
  float turn = atan(q.y, q.x) / TAU + 0.5;
  float px = fw / max(r * TAU, 1e-3);

  float pupil = 0.15 + 0.035 * uPulse - 0.05 * uFocus;
  float hot = 1.0 - smoothstep(pupil * 0.35, pupil, r);
  float c = 0.0;
  float a = 0.0;

  c += ringLine(r, pupil + 0.045, 0.006, fw);
  float tA = fract(turn + uTime * 0.03);
  // the ring of sixteen turning marks around the pupil: gold
  a += ringBand(r, 0.29, 0.36, fw) * angMarks(tA, 16.0, 0.34, px) * 0.85;
  c += ringBand(r, 0.43, 0.465, fw) * angMarks(turn, 64.0, 0.18, px) * 0.6;
  c += ringLine(r, 0.55, 0.004, fw) * 0.7;
  float tB = fract(turn - uTime * 0.02);
  c += ringBand(r, 0.62, 0.69, fw) * angMarks(tB, 3.0, 0.4, px) * 0.35;
  c += ringLine(r, 0.8, 0.003, fw) * 0.5;

  // crosshair in the outer band
  float outer = ringBand(r, 0.83, 0.99, fw);
  float lx = 1.0 - smoothstep(0.004, 0.004 + fwidth(q.y) * 1.5, abs(q.y));
  float ly = 1.0 - smoothstep(0.004, 0.004 + fwidth(q.x) * 1.5, abs(q.x));
  c += max(lx, ly) * outer * 0.8;
  a += ringBand(r, 0.87, 0.93, fw) * angMarks(fract(turn + 0.125), 4.0, 0.02, px) * 0.9;

  // the outer rings cover most of the glass sphere's face: dimmed, so the eye stays clear
  c *= mix(1.0, 0.3, smoothstep(0.38, 0.42, r));
  float fade = 1.0 - smoothstep(0.95, 1.05, r);
  vec3 col = (uColor * c + uAccent * a) * fade + uHot * hot * (1.4 + 0.6 * uPulse);
  gl_FragColor = vec4(col * uIntro, 1.0);
}
`;

/** Small bright heart in the middle, gives depth when the iris turns away. */
export const heartFragment = /* glsl */ `
uniform float uPulse;
uniform float uIntro;
uniform vec3 uHot;
uniform vec3 uColor;
varying vec3 vNormalV;
varying vec3 vViewPos;

void main() {
  float facing = abs(dot(normalize(vNormalV), normalize(-vViewPos)));
  // kept dim on purpose: the pupil must stay the brightest point
  vec3 col = mix(uColor, uHot, facing) * pow(facing, 2.0) * (0.12 + 0.18 * uPulse);
  gl_FragColor = vec4(col * uIntro, 1.0);
}
`;
