/** Minimal canvas surface needed to probe WebGL support (a fake in tests). */
export interface ProbeCanvas {
  getContext(contextId: string): unknown;
}

interface LoseContext {
  loseContext(): void;
}

/** Releases a probe context right away so it does not count against the browser's context limit. */
function release(gl: unknown): void {
  try {
    const ext = (gl as { getExtension?: (n: string) => unknown } | null)?.getExtension?.('WEBGL_lose_context');
    (ext as LoseContext | null | undefined)?.loseContext();
  } catch {
    // best effort
  }
}

/** Every uploaded picture fits in this on both sides (the fighter atlases, assets/sheet-spec.ts ATLAS_MAX_HERO). */
export const MIN_TEXTURE_SIZE = 4096;
/** WebGL 1 extensions Phaser throws without (its WebGLRenderer.setExtensions). */
const NEEDED = ['ANGLE_instanced_arrays', 'OES_vertex_array_object'];

interface ProbedGl {
  readonly MAX_TEXTURE_SIZE?: number;
  getParameter?: (name: number) => unknown;
  getSupportedExtensions?: () => readonly string[] | null;
}

/** False for a context Phaser would throw on, or one too small for the pictures (they would draw black, with no error). */
function canDraw(gl: ProbedGl): boolean {
  const extensions = gl.getSupportedExtensions?.();
  if (extensions && NEEDED.some((name) => !extensions.includes(name))) return false;
  const size = gl.getParameter?.(gl.MAX_TEXTURE_SIZE ?? 0x0d33);
  return typeof size !== 'number' || size >= MIN_TEXTURE_SIZE;
}

/**
 * True when the canvas yields a WebGL context the game can draw with. Phaser 4 is WebGL-only, so there is no canvas fallback,
 * and it asks for WebGL 1 (never WebGL 2), so that is what is probed.
 */
export function hasWebgl(canvas: ProbeCanvas): boolean {
  try {
    const gl = canvas.getContext('webgl') ?? canvas.getContext('experimental-webgl');
    const ok = gl != null && canDraw(gl);
    release(gl);
    return ok;
  } catch {
    return false;
  }
}

/** Set once a probe succeeds; a failed probe is retried on the next call. */
let confirmed = false;

/**
 * Probes at most once per page after a success: every match start (and Rematch) calls this, and `loseContext` waits for the GPU
 * process to drain, which blocked the main thread 6-10 s on a loaded SwiftShader Rematch.
 */
export function detectWebgl(forceNoWebgl: boolean, createCanvas: () => ProbeCanvas = () => document.createElement('canvas')): boolean {
  if (forceNoWebgl) return false;
  confirmed ||= hasWebgl(createCanvas());
  return confirmed;
}
