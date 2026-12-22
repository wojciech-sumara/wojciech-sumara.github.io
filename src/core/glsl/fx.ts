import { common } from './common';

/** Thin tilted orbit rings ("gyroscope"), dashed, pulsing with the heartbeat. */
export const gyroVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

export const gyroFragment = /* glsl */ `
${common}
uniform float uPulse;
uniform float uIntro;
uniform float uDashes;
uniform float uGap;
uniform float uStrength;
uniform vec3 uColor;
varying vec2 vUv;

void main() {
  float x = fract(vUv.x * uDashes);
  float dash = smoothstep(0.0, 0.02, x) * (1.0 - smoothstep(1.0 - uGap - 0.02, 1.0 - uGap, x));
  // reveal along the ring during boot
  float reveal = 1.0 - smoothstep(uIntro - 0.05, uIntro, vUv.x);
  float c = dash * reveal * uStrength * (0.65 + 0.45 * uPulse);
  gl_FragColor = vec4(uColor * c, 1.0);
}
`;

/** Floating dust around the core. */
export const particlesVertex = /* glsl */ `
uniform float uTime;
uniform float uPulse;
uniform float uIntro;
uniform float uSize;
uniform float uPixelRatio;
uniform float uSpin;
attribute float aSeed;
varying float vAlpha;

void main() {
  vec3 p = position * (1.0 + 0.035 * uPulse);
  float ang = uTime * (0.015 + 0.03 * aSeed) * uSpin;
  float cs = cos(ang);
  float sn = sin(ang);
  p.xy = mat2(cs, -sn, sn, cs) * p.xy;

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  float tw = 0.5 + 0.5 * sin(uTime * (0.8 + 2.2 * aSeed) + aSeed * 40.0);
  vAlpha = (0.2 + 0.8 * tw) * uIntro;
  gl_PointSize = uSize * uPixelRatio * (0.5 + aSeed) / -mv.z;
}
`;

export const particlesFragment = /* glsl */ `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = 1.0 - smoothstep(0.1, 0.5, d);
  gl_FragColor = vec4(uColor * a * vAlpha * 0.75, 1.0);
}
`;
