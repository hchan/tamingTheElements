/**
 * Gem outlines per element (G4 prep, docs/design/element-gems.md "Readability"). The shape differs per element, not only the
 * colour: fire = triangle, air = arrowhead, earth = stepped boulder, water = octagon (round stand-in, no trig). Procedural Graphics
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
  // A lopsided stepped boulder: a high block, a low shelf, a flat base. Two even peaks read as a missing-picture icon.
  earth: [
    { x: -0.8, y: 0.8 }, { x: -0.95, y: -0.1 }, { x: -0.6, y: -0.75 }, { x: 0.1, y: -0.95 },
    { x: 0.3, y: -0.3 }, { x: 0.85, y: -0.15 }, { x: 1, y: 0.8 },
  ],
  water: [
    { x: 0, y: -1 }, { x: 0.71, y: -0.71 }, { x: 1, y: 0 }, { x: 0.71, y: 0.71 },
    { x: 0, y: 1 }, { x: -0.71, y: 0.71 }, { x: -1, y: 0 }, { x: -0.71, y: -0.71 },
  ],
};

/** The element's bright accent (bursts, the Giant ring); the gems themselves are painted from STONES. */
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
 * The gems are muted cut stones (one flat shape read as an unpainted placeholder): a dark bed and halo, faces lit from the
 * upper left, a table facet, grain and a pale rim. The shape still says the element. The dark bed and halo also keep the
 * earth stone visible on the lit earth floor (idea earth-floor-patches-hard-to-see-1227).
 */
const STONES: Readonly<Record<GemElement, { dark: number; body: number; light: number; rim: number }>> = {
  fire: { dark: 0x1c0f0a, body: 0xa25a3c, light: 0xc07a52, rim: 0xd8b49a },
  air: { dark: 0x14181a, body: 0x8fa3ab, light: 0xc4d3d6, rim: 0xe4e6de },
  earth: { dark: 0x140e08, body: 0xa07c4a, light: 0xd2ae72, rim: 0xd8c294 },
  water: { dark: 0x0c141a, body: 0x3e6f8a, light: 0x5d8ea6, rim: 0xb9cdd2 },
};
const STONE = { haloWidth: 7, haloAlpha: 0.7, bedAlpha: 0.92, faceFloor: 0.5, shadeShare: 0.6, table: 0.45, grains: 7 } as const;

/**
 * The earth stone is three broad flat facets, not the radial fan of the others (dim fan faces read as a cracked tile): a lit
 * top left, a mid front and a shaded lower right, in unit radius. A short thin crack runs from the step to the middle.
 */
const EARTH_FACETS = {
  top: [{ x: -0.95, y: -0.1 }, { x: -0.6, y: -0.75 }, { x: 0.1, y: -0.95 }, { x: 0.3, y: -0.3 }, { x: -0.05, y: 0.1 }],
  front: [{ x: -0.8, y: 0.8 }, { x: -0.95, y: -0.1 }, { x: -0.05, y: 0.1 }, { x: 0.25, y: 0.8 }],
  shadow: [{ x: -0.05, y: 0.1 }, { x: 0.3, y: -0.3 }, { x: 0.85, y: -0.15 }, { x: 1, y: 0.8 }, { x: 0.25, y: 0.8 }],
} as const;
const EARTH_SHADOW = 0x5c452a;
const EARTH_CRACK: readonly GemPoint[] = [{ x: 0.3, y: -0.3 }, { x: 0.12, y: -0.1 }, { x: 0.18, y: 0.1 }];

const place = (pts: readonly GemPoint[], cx: number, cy: number, radius: number): GemPoint[] => pts.map((p) => ({ x: cx + p.x * radius, y: cy + p.y * radius }));

/** Traces the closed path through `pts` (the caller fills or strokes it). */
function trace(g: GemGraphicsLike, pts: readonly GemPoint[]): void {
  g.beginPath();
  pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
  g.closePath();
}

/** A small integer hash (no Math.random): the grain stays where it is from frame to frame. */
const grainHash = (a: number, b: number, c: number): number => (Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177)) >>> 8;

/** Draw one gem onto a Graphics-like object. */
export function drawGem(g: GemGraphicsLike, element: GemElement, cx: number, cy: number, radius: number, tick: number, reducedMotion: boolean): void {
  const glow = gemGlowAlpha(tick, reducedMotion);
  const pts = gemOutline(element, cx, cy, radius);
  const s = STONES[element];
  const face = STONE.faceFloor + glow * (1 - STONE.faceFloor);
  g.fillStyle(s.dark, STONE.bedAlpha);
  trace(g, pts);
  g.lineStyle(STONE.haloWidth, s.dark, STONE.haloAlpha);
  g.strokePath();
  g.fillPath();
  if (element === 'earth') {
    // The lit top stays opaque; the other two let the dark bed through a little and pulse with the glow.
    const dim = 0.78 + glow * 0.15;
    for (const [facet, color, alpha] of [[EARTH_FACETS.top, s.light, 1], [EARTH_FACETS.front, s.body, dim], [EARTH_FACETS.shadow, EARTH_SHADOW, dim]] as const) {
      g.fillStyle(color, alpha);
      trace(g, place(facet, cx, cy, radius));
      g.fillPath();
    }
  } else {
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length] ?? a;
      const side = a.x + b.x - 2 * cx + (a.y + b.y - 2 * cy); // below 0: the face looks up and left, to the light
      g.fillStyle(side < 0 ? s.light : s.body, side > radius * 0.5 ? face * STONE.shadeShare : face);
      trace(g, [{ x: cx, y: cy }, a, b]);
      g.fillPath();
    });
    g.fillStyle(s.body, face);
    trace(g, gemOutline(element, cx, cy, radius * STONE.table));
    g.fillPath();
  }
  const fleck = radius * 0.09;
  for (let i = 0; i < STONE.grains; i++) {
    const h = grainHash(Math.round(cx), Math.round(cy), i);
    const x = cx + (((h & 31) - 16) / 16) * radius * 0.45;
    const y = cy + ((((h >> 5) & 31) - 16) / 16) * radius * 0.45;
    g.fillStyle((h & 1024) === 0 ? s.dark : s.rim, 0.45);
    trace(g, [{ x: x - fleck, y }, { x, y: y - fleck }, { x: x + fleck, y: y + fleck / 2 }]);
    g.fillPath();
  }
  if (element === 'earth') {
    g.lineStyle(1, s.dark, 0.9);
    g.beginPath();
    place(EARTH_CRACK, cx, cy, radius).forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
    g.strokePath();
  }
  g.lineStyle(2, s.rim, 1);
  trace(g, pts);
  g.strokePath();
}
