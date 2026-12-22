/** Shared GLSL helpers: anti-aliased rings, bands and repeated angular marks. */
export const common = /* glsl */ `
#define PI 3.141592653589793
#define TAU 6.283185307179586

// Thin circle at "radius". w = half width, fw = pixel size (fwidth of r).
float ringLine(float r, float radius, float w, float fw) {
  return 1.0 - smoothstep(w, w + fw * 1.5, abs(r - radius));
}

// Filled band between r0 and r1.
float ringBand(float r, float r0, float r1, float fw) {
  return smoothstep(r0 - fw, r0 + fw, r) * (1.0 - smoothstep(r1 - fw, r1 + fw, r));
}

// n repeated marks around the circle. t = angle in turns (0..1),
// w = half width as a fraction of one period (0..0.5), px = pixel size in turns.
float angMarks(float t, float n, float w, float px) {
  float x = fract(t * n);
  float d = min(x, 1.0 - x);
  float aa = px * n;
  return 1.0 - smoothstep(w - aa, w + aa, d);
}

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
`;

/** Vertex shader that only forwards UVs (flat HUD planes). */
export const uvVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
