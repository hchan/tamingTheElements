/**
 * Gem outlines per element (G4 prep, docs/design/element-gems.md "Readability"). The shape differs per element, not only the
 * colour: fire = triangle, air = arrowhead, earth = square, water = octagon (round stand-in, no trig). Procedural Graphics
 * only; the draw is duck-typed so a test can record it. Drawn by `gem-view.ts`.
 */
export type GemElement = 'fire' | 'air' | 'earth' | 'water';

export const GEM_ELEMENTS: readonly GemElement[] = ['fire', 'air', 'earth', 'water'];

export interface GemPoint {
  readonly x: number;
  readonly y: number;
}

/** Unit-radius outlines as fixed literals (no trig, engine-independent). */
const OUTLINES: Readonly<Record<GemElement, readonly GemPoint[]>> = {
  fire: [{ x: 0, y: -1 }, { x: 0.87, y: 0.5 }, { x: -0.87, y: 0.5 }],
  air: [{ x: 0, y: -1 }, { x: 1, y: 0.6 }, { x: 0, y: 0.1 }, { x: -1, y: 0.6 }],
  earth: [{ x: -0.8, y: -0.8 }, { x: 0.8, y: -0.8 }, { x: 0.8, y: 0.8 }, { x: -0.8, y: 0.8 }],
  water: [
    { x: 0, y: -1 }, { x: 0.71, y: -0.71 }, { x: 1, y: 0 }, { x: 0.71, y: 0.71 },
    { x: 0, y: 1 }, { x: -0.71, y: 0.71 }, { x: -1, y: 0 }, { x: -0.71, y: -0.71 },
  ],
};

export const GEM_COLORS: Readonly<Record<GemElement, number>> = { fire: 0xff6a2a, air: 0xcfe9f5, earth: 0x9a7a4a, water: 0x3aa0ff };

/** Debris silhouettes, distinct from the four gem outlines. */
export type DebrisShape = 'shard' | 'drop' | 'wisp' | 'grit';

export const DEBRIS_SHAPES: readonly DebrisShape[] = ['shard', 'drop', 'wisp', 'grit'];

const DEBRIS_OUTLINES: Readonly<Record<DebrisShape, readonly GemPoint[]>> = {
  shard: [{ x: -0.3, y: -1 }, { x: 0.6, y: -0.2 }, { x: 0.2, y: 1 }, { x: -0.7, y: 0.3 }, { x: -0.5, y: -0.5 }],
  drop: [{ x: 0, y: -1 }, { x: 0.5, y: -0.1 }, { x: 0.6, y: 0.4 }, { x: 0.3, y: 0.85 }, { x: -0.3, y: 0.85 }, { x: -0.6, y: 0.4 }, { x: -0.5, y: -0.1 }],
  wisp: [{ x: -1, y: 0.1 }, { x: -0.3, y: -0.35 }, { x: 0.6, y: -0.2 }, { x: 1, y: 0.15 }, { x: 0.2, y: 0.05 }, { x: -0.5, y: 0.3 }],
  grit: [{ x: -0.6, y: -0.5 }, { x: 0.1, y: -0.75 }, { x: 0.7, y: -0.15 }, { x: 0.45, y: 0.6 }, { x: -0.3, y: 0.7 }, { x: -0.75, y: 0.15 }],
};

/** Per-element debris shapes (cycled over the shards of a burst). */
export const ELEMENT_DEBRIS: Readonly<Record<GemElement, readonly DebrisShape[]>> = {
  fire: ['shard', 'grit'],
  water: ['drop'],
  air: ['wisp', 'shard'],
  earth: ['grit', 'shard', 'drop'],
};

/** The closed debris outline (first vertex not repeated) scaled to `radius` and centred on (cx, cy). */
export function debrisOutline(shape: DebrisShape, cx: number, cy: number, radius: number): GemPoint[] {
  return DEBRIS_OUTLINES[shape].map((p) => ({ x: cx + p.x * radius, y: cy + p.y * radius }));
}

/** The closed outline (first vertex not repeated) scaled to `radius` and centred on (cx, cy). */
export function gemOutline(element: GemElement, cx: number, cy: number, radius: number): GemPoint[] {
  return OUTLINES[element].map((p) => ({ x: cx + p.x * radius, y: cy + p.y * radius }));
}

/** Glow alpha: a 120-tick triangle wave between 0.35 and 0.85; reduced motion holds a steady value. */
export const GEM_GLOW_STEADY = 0.6;
export function gemGlowAlpha(tick: number, reducedMotion: boolean): number {
  if (reducedMotion) return GEM_GLOW_STEADY;
  const phase = ((tick % 120) + 120) % 120;
  const tri = phase < 60 ? phase : 120 - phase;
  return 0.35 + (tri / 60) * 0.5;
}

interface GemGraphicsLike {
  fillStyle(color: number, alpha?: number): unknown;
  lineStyle(width: number, color: number, alpha?: number): unknown;
  beginPath(): unknown;
  moveTo(x: number, y: number): unknown;
  lineTo(x: number, y: number): unknown;
  closePath(): unknown;
  fillPath(): unknown;
  strokePath(): unknown;
}

/**
 * The earth gem's tan square all but vanished into the lit earth floor (idea earth-floor-patches-hard-to-see-1227), so it alone
 * sits on a dark bed with a dark halo, under a bone-pale rim.
 */
const EARTH_GEM_BED = { haloWidth: 7, dark: 0x140e08, haloAlpha: 0.7, bedAlpha: 0.85, fillShare: 0.6, rim: 0xd8c294 } as const;

/** Draw one gem (glow fill plus a solid outline) onto a Graphics-like object. */
export function drawGem(g: GemGraphicsLike, element: GemElement, cx: number, cy: number, radius: number, tick: number, reducedMotion: boolean): void {
  const pts = gemOutline(element, cx, cy, radius);
  const color = GEM_COLORS[element];
  g.fillStyle(color, gemGlowAlpha(tick, reducedMotion));
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  g.closePath();
  const earth = element === 'earth' && (globalThis as { __OLD_SCREE__?: boolean }).__OLD_SCREE__ !== true;
  if (earth) {
    g.lineStyle(EARTH_GEM_BED.haloWidth, EARTH_GEM_BED.dark, EARTH_GEM_BED.haloAlpha);
    g.strokePath();
    g.fillStyle(EARTH_GEM_BED.dark, EARTH_GEM_BED.bedAlpha);
    g.fillPath();
    g.fillStyle(color, gemGlowAlpha(tick, reducedMotion) * EARTH_GEM_BED.fillShare);
  }
  g.fillPath();
  g.lineStyle(2, earth ? EARTH_GEM_BED.rim : color, 1);
  g.strokePath();
}
