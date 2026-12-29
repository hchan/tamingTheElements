/**
 * View-only in-game readability tweaks for fx sprites the art-director found weak (ideas/done/fx-ingame-scale-tweaks.md):
 * a larger DRAWN size, full alpha and additive blend. The sim hit box (w/h) is never touched; the projectile view applies this after
 * it has worked out the drawn size. No Phaser import, so it is unit-testable.
 */
interface FxDrawTweak {
  /** Multiplier on the drawn width and height. */
  readonly scale: number;
  /** Floor for the drawn alpha (1 = fully opaque). */
  readonly minAlpha: number;
  /** Multiplier applied after the floor (abyssFlash 0.9 keeps some teal in the core). */
  readonly alphaMul: number;
  /** Draw with additive blending (the sprite glows instead of reading as a dark box). */
  readonly additive: boolean;
  /** Optional tint multiplied into the art (pale teal lifts a dark-teal sprite off its own caster). */
  readonly tint?: number;
  /** Optional flat-colour silhouette drawn additively behind the art (a dark sprite cannot be lightened by tint or additive blend). */
  /** Draw depth override: sprites that spawn inside the caster's body hide under the fighter at the default depth 0. */
  readonly depth?: number;
  readonly haloFill?: number;
  readonly haloAlpha?: number;
  readonly haloScale?: number;
  /** Turn the sprite to the attack heading (no west mirror) instead of the flat east/west melee look. */
  readonly headingRotate?: boolean;
  /** Shift the drawn sprite this many px along the heading, off the hero. */
  readonly forwardPx?: number;
  /** Part of the art to draw (x, y, w, h in the sprite's own frame), for art that does not sit in the middle of it. */
  readonly crop?: readonly [number, number, number, number];
  /** Extra clockwise degrees on the heading, for art whose long axis stands across its flight. */
  readonly turn?: number;
  /** Multiplier on the art's own width (across the flight once turned), for art far wider than a thin hit strip. */
  readonly widthMul?: number;
}

export const FX_DRAW_TWEAKS: Readonly<Record<string, FxDrawTweak>> = {
  cinderSpray: { scale: 1.5, minAlpha: 1, alphaMul: 1, additive: true },
  // The burst sits left of the middle of its 80x80 art, with a stray piece at the right edge: draw the 57 px square round the burst
  // (scale 1.8 * 57 / 80, so it is as big as before) and it lands on the hit box.
  abyssFlash: { scale: 1.28, minAlpha: 0, alphaMul: 0.9, additive: true, crop: [0, 11, 57, 57] },
  // forgeGore read as a symmetric starburst on the target: turn it to the heading, push it 20 px ahead, and draw it 15% smaller so the damage number shows.
  forgeGore: { scale: 0.85, minAlpha: 0, alphaMul: 1, additive: false, headingRotate: true, forwardPx: 20 },
  // An upright S-whip in square art on a 110x10 strip: unturned it was drawn 95 px tall. Lay it along the flight, narrow.
  stingingFilament: { scale: 1, minAlpha: 0, alphaMul: 1, additive: false, turn: 90, widthMul: 0.4 },
  // The 8-frame loop is a dark-teal worm that starts inside Abyssor's teal body. Additive/tint on dark art shows nothing (captured), so
  // it stays a normal-blend 1.5x worm and gets a pale-teal flat silhouette halo that separates it from the body and the floor.
  abyssalPull: { scale: 1.5, minAlpha: 0, alphaMul: 0.95, additive: false, haloFill: 0xbff4f0, haloAlpha: 0.85, haloScale: 1.35, depth: 400 },
};

/** Abyssal Pull procedural tendril: it starts this many px from the caster (was 8) so it does not pile onto the sprite/body. */
export const PULL_TENDRIL_START_PX = 44;

const DIR8_UNIT_X = [1, 1, 0, -1, -1, -1, 0, 1] as const;
const DIR8_UNIT_Y = [0, -1, -1, -1, 0, 1, 1, 1] as const;
const DIAG = 0.7071;

/** Screen offset of `px` along dir8 `dir` (0 east, counter-clockwise; y down). No trig: diagonals use a fixed 1/sqrt2. */
export function headingOffset(dir: number, px: number): { dx: number; dy: number } {
  const d = dir & 7;
  const k = d % 2 === 1 ? DIAG : 1;
  return { dx: (DIR8_UNIT_X[d] ?? 0) * k * px, dy: (DIR8_UNIT_Y[d] ?? 0) * k * px };
}

interface FxDrawResult { readonly w: number; readonly h: number; readonly alpha: number; readonly additive: boolean }

/** The drawn size, alpha and blend for `sprite`; unlisted sprites come back unchanged. */
export function applyFxTweak(sprite: string, w: number, h: number, alpha: number): FxDrawResult {
  const t = FX_DRAW_TWEAKS[sprite];
  if (!t) return { w, h, alpha, additive: false };
  return { w: w * t.scale, h: h * t.scale, alpha: Math.max(alpha, t.minAlpha) * t.alphaMul, additive: t.additive };
}
