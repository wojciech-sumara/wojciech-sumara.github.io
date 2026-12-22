import { common } from './common';

/**
 * Bands of the dial (share of its radius), from the inside out; the gaps fall between rings. In standby each band is
 * a layer of its own (the tower, core/activation.ts); closed up they lie exactly on the full dial.
 */
export const DIAL_BANDS: Array<[number, number]> = [
  [0, 0.39],
  [0.39, 0.44],
  [0.44, 0.535],
  [0.535, 0.59],
  [0.59, 0.68],
  [0.68, 0.78],
  [0.78, 1.01],
];
/** How gold each band is (as the copper rings of a reactor): the segmented ring and the two brackets. */
export const DIAL_GOLD = [0, 0, 0.85, 0, 0.7, 0, 0];

/** The full dial's gold, as a GLSL expression of r. */
const goldBands = DIAL_BANDS.map(([from, to], i) =>
  DIAL_GOLD[i] ? `${DIAL_GOLD[i].toFixed(2)} * step(${from.toFixed(3)}, r) * (1.0 - step(${to.toFixed(3)}, r))` : '',
)
  .filter(Boolean)
  .join(' + ');

/**
 * Flat HUD dial that faces the camera. It does not follow the cursor:
 * it breathes with the heartbeat, sends pulse waves outwards and drifts very slowly.
 * Radii are in plane units: 1.0 = HUD_RADIUS world units.
 * layer: draws only the band uBand (and skips the rest early), as gold as uAmber, at uLayerAlpha.
 */
function dial(layer: boolean): string {
  return /* glsl */ `
${common}
uniform float uTime;
uniform float uPulse;   // heartbeat envelope, 0..~1.2
uniform float uWave1;   // progress 0..1 of the first pulse wave (hidden outside)
uniform float uWave2;   // progress 0..1 of the second, weaker wave
uniform float uIntro;   // 0..1 boot progress
uniform float uSpin;    // slow drift multiplier (0 = no drift)
uniform vec3 uColor;
uniform vec3 uAccent;
varying vec2 vUv;
${layer ? 'uniform vec2 uBand;\nuniform float uAmber;\nuniform float uLayerAlpha;' : ''}

float waveRadius(float ph) {
  return mix(0.335, 1.0, 1.0 - pow(1.0 - ph, 2.2));
}

float pulseWave(float r, float ph, float fw) {
  if (ph <= 0.0 || ph >= 1.0) return 0.0;
  float width = 0.002 + 0.025 * ph;
  return (1.0 - smoothstep(0.0, width + fw, abs(r - waveRadius(ph)))) * pow(1.0 - ph, 1.8);
}

float waveGlow(float r, float ph) {
  if (ph <= 0.0 || ph >= 1.0) return 0.0;
  float d = (r - waveRadius(ph)) / 0.035;
  return exp(-d * d) * (1.0 - ph);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  // seven layers on top of each other in standby: each skips the dial outside its own band
  if (r > 1.0${layer ? ' || r < uBand.x - 0.02 || r > uBand.y + 0.02' : ''}) discard;

  float fw = fwidth(r);
  float turn = atan(p.y, p.x) / TAU + 0.5;
  float px = fw / max(r * TAU, 1e-4);

  float rr = r / (1.0 + 0.014 * uPulse);   // breathing
  float t = uTime;
  float c = 0.0;  // cyan
  float a = 0.0;  // amber accent

  // 1. ring hugging the core
  c += ringLine(rr, 0.335, 0.0018, fw) * 0.9;

  // 2. three arcs
  float tA = fract(turn + t * 0.010 * uSpin);
  c += ringBand(rr, 0.362, 0.374, fw) * angMarks(tA, 3.0, 0.36, px) * 0.42;

  // 3. tick dial: 72 minor + 12 major ticks
  float major = angMarks(turn, 12.0, 0.006, px);
  float minor = angMarks(turn, 72.0, 0.08, px);
  c += ringBand(rr, 0.402, 0.414 + 0.022 * major, fw) * max(minor * 0.45, major) * 0.85;

  // 4. thin dim ring
  c += ringLine(rr, 0.47, 0.0012, fw) * 0.32;

  // 5. segmented ring, partly hidden
  float tB = fract(turn - t * 0.007 * uSpin);
  float segMask = angMarks(fract(tB + 0.125), 1.0, 0.37, px);
  c += ringBand(rr, 0.5, 0.517, fw) * angMarks(tB, 48.0, 0.3, px) * segMask * 0.6;

  // 6. dotted ring
  c += ringBand(rr, 0.558, 0.565, fw) * angMarks(turn, 120.0, 0.13, px) * 0.5;

  // 7. two large brackets + amber notches at their centres
  float tC = fract(turn + 0.25 + t * 0.004 * uSpin);
  c += ringBand(rr, 0.62, 0.631, fw) * angMarks(tC, 2.0, 0.28, px) * 0.75;
  a += ringBand(rr, 0.642, 0.66, fw) * angMarks(tC, 2.0, 0.008, px) * 0.9;

  // 8. fine outer dial
  c += ringBand(rr, 0.70, 0.711, fw) * angMarks(turn, 180.0, 0.1, px) * 0.26;
  c += ringLine(rr, 0.72, 0.001, fw) * 0.2;

  // 9. faint outer ring with cardinal markers
  c += ringLine(rr, 0.86, 0.0012, fw) * 0.18;
  a += ringBand(rr, 0.83, 0.875, fw) * angMarks(turn, 4.0, 0.004, px) * 0.55;

  // radar-like sweep
  float diff = fract(fract(t * 0.06) - turn);
  c += exp(-diff * 16.0) * ringBand(rr, 0.34, 0.74, fw) * 0.035;

  // heartbeat: two waves ("lub-dub") that also light up the rings they pass
  float ph1 = uWave1;
  float ph2 = uWave2;
  c *= 0.78 + 0.3 * uPulse + 1.6 * (waveGlow(r, ph1) + 0.6 * waveGlow(r, ph2));
  c += pulseWave(r, ph1, fw) * 0.5 + pulseWave(r, ph2, fw) * 0.28;

  // boot: reveal from the centre outwards with a bright leading edge
  float front = uIntro * 1.06;
  float reveal = 1.0 - smoothstep(front - 0.06, front, r);
  float edgeD = (r - front) / 0.012;
  float edge = exp(-edgeD * edgeD) * (1.0 - uIntro);

  float vignette = 1.0 - smoothstep(0.82, 1.0, r);
  vec3 col = (uColor * c + uAccent * a) * reveal * vignette + uColor * edge * 0.9;

  // gold bands; the heartbeat's wave line stays cyan wherever it runs
  float waveLine = pulseWave(r, uWave1, fw) * 0.5 + pulseWave(r, uWave2, fw) * 0.28;
  vec3 gold = (uAccent * (c - waveLine + a) + uColor * waveLine) * reveal * vignette;
  col = mix(col, gold, ${layer ? 'uAmber' : goldBands});
  ${layer ? 'float band = step(uBand.x, r) * (1.0 - step(uBand.y, r));\n  col *= band * uLayerAlpha;' : ''}
  gl_FragColor = vec4(col, 1.0);
}
`;
}

/** The full dial. */
export const ringsFragment = dial(false);
/** One band of the dial, a layer of the standby tower. */
export const ringsLayerFragment = dial(true);
