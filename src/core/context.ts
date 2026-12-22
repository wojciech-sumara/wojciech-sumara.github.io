/**
 * The WebGL 2 context the 3D core draws with, asked of the browser before three.js loads (src/main.ts). Where the
 * browser cannot draw WebGL 2 (Firefox on a machine without a graphics card, for one), three.js would write an error to
 * the console before giving up; this way the still picture of the core is shown at once, three.js is not even
 * downloaded, and no second context is made just to find out.
 */

/** What three.js asks for itself with the core's settings (src/core/HoloCore.ts): it always asks for alpha. */
const ATTRIBUTES: WebGLContextAttributes = {
  alpha: true,
  depth: true,
  stencil: false,
  antialias: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
  failIfMajorPerformanceCaveat: false,
};

/** The core's context on its own canvas, or null where the browser cannot draw WebGL 2 here. */
export function coreContext(canvas: HTMLCanvasElement): WebGL2RenderingContext | null {
  try {
    return canvas.getContext('webgl2', ATTRIBUTES);
  } catch {
    return null;
  }
}
