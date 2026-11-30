/**
 * Per-element halo style for idle auras (pure, no Phaser). Fire, air, water and void glow additively around the body;
 * earth is a flat, dark, normal-blend dust pall at the feet, so it never reads as a second fire. Peak alpha stays in
 * idle-aura-view.ts (`haloAlpha`).
 */
export interface HaloStyle {
  readonly color: number;
  /** True: additive blend. False: normal blend. */
  readonly add: boolean;
  /** Halo centre as a fraction of the box height, from the box top. */
  readonly cy: number;
  /** Halo size as a multiple of the box width and height. */
  readonly w: number;
  readonly h: number;
}

const glow = (color: number, w = 2.1, h = 1.6): HaloStyle => ({ color, add: true, cy: 0.55, w, h });

export const HALO_STYLE: Readonly<Record<string, HaloStyle>> = {
  fire: glow(0xffa040, 3.2, 2.4),
  air: glow(0xa8d0ff),
  water: glow(0x6ab4ff, 3.3, 2.5),
  void: glow(0x9a6bff),
  earth: { color: 0xa88858, add: false, cy: 0.95, w: 1.6, h: 0.35 },
};

const FALLBACK: HaloStyle = glow(0xffffff);

export function haloStyle(element: string): HaloStyle {
  return HALO_STYLE[element] ?? FALLBACK;
}
