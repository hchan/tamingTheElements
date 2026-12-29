import type Phaser from 'phaser';

/**
 * A slow, dim, per-element Phaser 4 simplex-noise layer over the tiled floor (view only, WP tilemap-noise-lighting-backdrop).
 * Grim and desaturated: the two noise colours are near-black and a muted tint of the element (embers, murk, haze, grit), the layer
 * is faint and drifts at a crawl, so it adds texture without hurting fighter readability. Reduced motion holds it still; a renderer
 * without the Noise game object (Canvas, or an old build) is skipped without a crash.
 */
export const NOISE_DEPTH = -0.78;
/** Per stage (1 fire, 2 water, 3 earth, 4 air): layer alpha, flow speed (noise flow units per second), the dark and the muted colour. */
export const STAGE_NOISE = [
  { alpha: 0.16, speed: 0.06, dark: 0x120704, tint: 0x7a3b1c },
  { alpha: 0.14, speed: 0.04, dark: 0x050c12, tint: 0x2f5266 },
  { alpha: 0.12, speed: 0.01, dark: 0x0d0a06, tint: 0x5e4a30 },
  { alpha: 0.1, speed: 0.08, dark: 0x0b0f14, tint: 0x6d7f8c },
] as const;

interface StageNoise {
  /** Shows the layer of `stage` (1 to 4; 0 hides it), faded by `alpha`, advanced to `ms`; reduced motion freezes the flow. */
  update(stage: number, alpha: number, ms: number, reduced: boolean): void;
  /** Probe: whether a noise object exists, is visible, its alpha and flow. */
  probe(): { made: boolean; visible: boolean; alpha: number; flow: number };
  destroy(): void;
}

interface NoiseObj {
  noiseFlow: number;
  setNoiseColor(start: number[], end: number[]): unknown;
  setDepth(d: number): unknown;
  setOrigin(x: number, y: number): unknown;
  setVisible(v: boolean): unknown;
  destroy(): void;
}

type Factory = (config: object, x: number, y: number, w: number, h: number) => NoiseObj;

/** The noise factory when this renderer can draw it (WebGL, v4 `add.noisesimplex2d`), else undefined. */
function factoryOf(scene: Phaser.Scene): Factory | undefined {
  // Loosely typed: test scenes and odd hosts may lack sys.game.
  const renderer = (scene as { sys?: { game?: { renderer?: { type?: number } } } }).sys?.game?.renderer;
  if (renderer?.type !== 2) return undefined; // Phaser.WEBGL
  const add = scene.add as unknown as { noisesimplex2d?: Factory };
  const f = add.noisesimplex2d;
  return typeof f === 'function' ? (c, x, y, w, h) => f.call(add, c, x, y, w, h) : undefined;
}

/** Writes `rgb` (0xRRGGBB) and `alpha` as 0-1 floats into `out` (reused each frame; setNoiseColor reads it at once). */
function rgba(rgb: number, alpha: number, out: number[]): number[] {
  out[0] = ((rgb >> 16) & 255) / 255;
  out[1] = ((rgb >> 8) & 255) / 255;
  out[2] = (rgb & 255) / 255;
  out[3] = alpha;
  return out;
}
const scratchA: number[] = [0, 0, 0, 1];
const scratchB: number[] = [0, 0, 0, 1];

export function mountStageNoise(scene: Phaser.Scene, w: number, h: number): StageNoise {
  let obj: NoiseObj | undefined;
  let kind = 0;
  let broken = false;
  let visible = false;
  let alphaNow = 0;
  let flowNow = 0;
  /** The flow clock: advances with time unless reduced motion holds it where it was. */
  let clockMs = 0;
  return {
    update(stage, alpha, ms, reduced): void {
      const cfg = stage >= 1 && stage <= 4 ? STAGE_NOISE[stage - 1] : undefined;
      if (!cfg || broken) {
        obj?.setVisible(false);
        visible = false;
        return;
      }
      if (!obj || kind !== stage) {
        obj?.destroy();
        obj = undefined;
        const make = factoryOf(scene);
        if (!make) {
          console.debug('stage noise unavailable: no noise factory');
          broken = true;
          visible = false;
          return;
        }
        try {
          obj = make({ noiseCells: [6, (4 * h) / 720], noiseIterations: 3, noiseWarpAmount: 0.4, noiseSeed: stage * 17 }, 0, 0, w, h);
          obj.setOrigin(0, 0);
          obj.setDepth(NOISE_DEPTH);
          kind = stage;
        } catch (err) {
          console.debug('stage noise unavailable', err);
          obj = undefined;
          broken = true;
          visible = false;
          return;
        }
      }
      if (!reduced) clockMs = ms;
      flowNow = (clockMs / 1000) * cfg.speed;
      alphaNow = cfg.alpha * alpha;
      obj.noiseFlow = flowNow;
      obj.setVisible(true);
      // A Shader ignores setAlpha (a NOOP in Phaser 4), so the layer drew fully opaque and hid the painted floor, tiles and decor
      // below it. The alpha lives in the noise colours instead (the shader premultiplies them).
      obj.setNoiseColor(rgba(cfg.dark, alphaNow, scratchA), rgba(cfg.tint, alphaNow, scratchB));
      visible = true;
    },
    probe: () => ({ made: obj !== undefined, visible, alpha: alphaNow, flow: flowNow }),
    destroy(): void {
      obj?.destroy();
      obj = undefined;
    },
  };
}
