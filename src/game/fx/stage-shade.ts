import type Phaser from 'phaser';

/**
 * Value separation between fighters and the stage floor (view only), above the painted floor and below the ground shadow and
 * the sprites, so fighters never get a darker or lighter hero art, only a floor that contrasts with them:
 * - Fire (QA r128: Sindarosa and Fiara sit on the same orange-brown as the floor): a soft dark umber pool under each fighter's
 *   body (the fighting-game way: value contrast, not an outline). Skipped under high contrast, which draws its own outlines.
 * - Air (r30: the floor is near white, so pale fighters vanish): one soft indigo wash over the whole floor, plus a cool dark contact pool under each fighter.
 * A fixed pool of images, one generated texture and one rectangle; nothing allocates per frame.
 */
const SHADE_DEPTH = -0.65;
/** Dark umber (never pure black, so the floor stays warm) and its peak alpha at the pool's centre. */
const SHADE_TINT = 0x1a0b07;
export const SHADE_ALPHA = 0.85;
/** Air (art-director pass on arena-floor-contrast-air-water: Echo nearly vanishes on the pale floor): a cooler, fainter contact shadow under each fighter. */
const AIR_SHADE_TINT = 0x070a14;
export const AIR_SHADE_ALPHA = 0.6;
/** Pale heroes' opposite: a dark body (Wispera's navy mist) is lost on the dark umber pool, so its pool is a lifted cool slate instead (QA r65). */
const LIT_TINT = 0xd6e4ff;
export const LIT_SHADE_ALPHA = 1;
const MAX_SHADES = 8;
const KEY = 'fire-lane-shade';

interface ShadeRect {
  readonly cx: number;
  readonly cy: number;
  readonly w: number;
  readonly h: number;
}

/** The pool for a fighter's visual box (x, y, w, h): wider than the body, centred a little below its middle, so it reads as cast on the floor. Pure. */
export function shadeRect(x: number, y: number, w: number, h: number): ShadeRect {
  return { cx: x + w / 2, cy: y + h * 0.55, w: w * 2.1, h: h * 1.3 };
}

export interface StageShade {
  /** Shows the shades of `stage` (1 fire pools, 4 air pools, one per box in `boxes`: x, y, w, h each, `n` of them; 4 also the air wash), faded by `alpha`; hides the rest. */
  update(stage: number, alpha: number, highContrast: boolean, boxes: ArrayLike<number>, n: number, lit?: ArrayLike<number>): void;
  /** Fire pools currently visible (test probe). */
  visible(): number;
  destroy(): void;
}

function ensureTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(KEY)) return;
  const tex = scene.textures.createCanvas(KEY, 128, 128);
  const ctx = tex?.getContext();
  if (!tex || !ctx) return;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  tex.refresh();
}

/** `w` x `h` is the arena, `airDepth` the depth of the air wash. */
export function mountStageShade(scene: Phaser.Scene, w: number, h: number, airDepth: number): StageShade {
  let pool: Phaser.GameObjects.Image[] = [];
  let air: Phaser.GameObjects.Rectangle | undefined;
  let shown = 0;
  return {
    update(stage, alpha, highContrast, boxes, n, lit): void {
      if (stage === 4 && !air) air = scene.add.rectangle(0, 0, w, h, 0x2a3a66, 0.2).setOrigin(0, 0).setDepth(airDepth);
      air?.setVisible(stage === 4).setAlpha(alpha);
      const on = (stage === 1 || stage === 4) && !highContrast;
      const air4 = stage === 4;
      if (on && pool.length === 0) {
        ensureTexture(scene);
        pool = Array.from({ length: MAX_SHADES }, () => scene.add.image(0, 0, KEY).setTint(SHADE_TINT).setDepth(SHADE_DEPTH).setVisible(false));
      }
      shown = 0;
      pool.forEach((img, i) => {
        if (!on || i >= n) return void img.setVisible(false);
        const bx = boxes[i * 4] ?? 0;
        const by = boxes[i * 4 + 1] ?? 0;
        const bw = boxes[i * 4 + 2] ?? 0;
        const bh = boxes[i * 4 + 3] ?? 0;
        const pale = !air4 && (lit?.[i] ?? 0) !== 0;
        // A pale halo hugs the body (its centre, not the cast pool below it), so the dark silhouette parts from the floor all round.
        const r = pale ? { cx: bx + bw / 2, cy: by - bh * 0.13, w: bw * 1.4, h: bh * 1.4 } : shadeRect(bx, by, bw, bh);
        img.setBlendMode(pale ? 1 : 0).setTint(pale ? LIT_TINT : air4 ? AIR_SHADE_TINT : SHADE_TINT).setVisible(true).setAlpha((pale ? LIT_SHADE_ALPHA : air4 ? AIR_SHADE_ALPHA : SHADE_ALPHA) * alpha).setPosition(r.cx, r.cy).setDisplaySize(r.w, r.h);
        shown++;
      });
    },
    visible: () => shown,
    destroy(): void {
      for (const s of pool) s.destroy();
      air?.destroy();
      pool = [];
      air = undefined;
    },
  };
}
