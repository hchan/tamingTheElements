import { hash01 } from './grim-fx';
import { gemOutline, type GemElement, type GemPoint } from './gem-shapes';

/**
 * Gem pickup and fizzle burst geometry per element (G4 prep, docs/design/element-gems.md; ideas/brainstorm/element-gems-g4.md). Pure
 * and view-only, in the style of spore-specks.ts: a fixed table plus `hash01` scatter, so a stepped probe shows any frame. No Phaser,
 * no sim RNG, no trig. Not mounted until G1 lands. Grim and textured: dull weighted palettes (ember, silt, slate, loam), hard-edged
 * shards with a dark rim, no additive glow. Pickup throws the element's own shards outward; fizzle drops a few heavy dull flecks
 * that fall (fire ash, water drip, air wisp, earth crumble). Reduced motion holds one still, quiet frame.
 */
export type BurstKind = 'pickup' | 'fizzle';
/** Shard shapes: the element's own gem outline, plus further silhouettes that read as its debris. */
export type ShardShape = GemElement;

interface BurstSpec {
  readonly pickupCount: number;
  readonly fizzleCount: number;
  /** Shapes cycled over the shards; differs per element (own gem shape first). */
  readonly shapes: readonly ShardShape[];
  /** Weighted palette (weights sum to 100). */
  readonly palette: readonly { readonly color: number; readonly weight: number }[];
  /** Throw distance (px) of a pickup shard, shard radius range (px), gravity (px/tick^2); negative gravity rises (air). */
  readonly throwMin: number;
  readonly throwMax: number;
  readonly radiusMin: number;
  readonly radiusMax: number;
  readonly gravity: number;
}

export const BURST_SPECS: Readonly<Record<GemElement, BurstSpec>> = {
  fire: {
    pickupCount: 10, fizzleCount: 5, shapes: ['fire', 'air'],
    palette: [{ color: 0x7a2a12, weight: 40 }, { color: 0xb5481c, weight: 30 }, { color: 0x2e2018, weight: 20 }, { color: 0xd9822e, weight: 10 }],
    throwMin: 24, throwMax: 56, radiusMin: 3, radiusMax: 7, gravity: 0.02,
  },
  water: {
    pickupCount: 8, fizzleCount: 6, shapes: ['water'],
    palette: [{ color: 0x23506e, weight: 40 }, { color: 0x2f7aa8, weight: 30 }, { color: 0x1a2a36, weight: 20 }, { color: 0x6ea8c4, weight: 10 }],
    throwMin: 20, throwMax: 48, radiusMin: 3, radiusMax: 6, gravity: 0.06,
  },
  air: {
    pickupCount: 7, fizzleCount: 4, shapes: ['air', 'earth'],
    palette: [{ color: 0x7c8a90, weight: 40 }, { color: 0x9fb2ba, weight: 30 }, { color: 0x4a555a, weight: 20 }, { color: 0xc5d6dc, weight: 10 }],
    throwMin: 28, throwMax: 64, radiusMin: 2, radiusMax: 5, gravity: -0.015,
  },
  earth: {
    pickupCount: 12, fizzleCount: 7, shapes: ['earth', 'fire', 'water'],
    palette: [{ color: 0x5c4a2c, weight: 40 }, { color: 0x7e6a42, weight: 30 }, { color: 0x2c2418, weight: 20 }, { color: 0x9a8458, weight: 10 }],
    throwMin: 16, throwMax: 40, radiusMin: 3, radiusMax: 8, gravity: 0.08,
  },
};

export const BURST_LIFE = { pickup: 24, fizzle: 32 } as const;
export const BURST_ALPHA = 0.9;
export const BURST_RIM = { color: 0x1c1710, width: 1 } as const;
/** Fizzle flecks only drift a short way before they fall. */
export const FIZZLE_THROW_SCALE = 0.35;
/** Reduced motion: one still shard, age-independent. */
export const BURST_STILL_ALPHA = 0.5;
export const BURST_STILL_RADIUS = 5;

export interface BurstShard {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly a: number;
  readonly color: number;
  readonly shape: ShardShape;
}

/** Eight unit vectors (no trig); a per-shard skew keeps the fan irregular. */
const DIRS: readonly (readonly [number, number])[] = [[1, 0], [0.924, 0.383], [0.707, 0.707], [0.383, 0.924], [0, 1], [-0.383, 0.924], [-0.707, 0.707], [-0.924, 0.383]];
const SALT: Readonly<Record<GemElement, number>> = { fire: 300, water: 400, air: 500, earth: 600 };
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const burstCount = (element: GemElement, kind: BurstKind): number => (kind === 'pickup' ? BURST_SPECS[element].pickupCount : BURST_SPECS[element].fizzleCount);
export const burstLife = (kind: BurstKind): number => BURST_LIFE[kind];

function pickColor(spec: BurstSpec, h: number): number {
  let acc = 0;
  for (const p of spec.palette) {
    acc += p.weight / 100;
    if (h < acc) return p.color;
  }
  return spec.palette[0]?.color ?? 0;
}

/**
 * Shards `age` ticks after the burst at (x, y). `seed` (e.g. the gem id) varies the scatter; the same arguments always give the same
 * output. Empty outside 0..life. Reduced motion returns one still shard for the whole life.
 */
export function gemBurst(element: GemElement, kind: BurstKind, x: number, y: number, age: number, seed: number, reduced: boolean): readonly BurstShard[] {
  const spec = BURST_SPECS[element];
  const life = BURST_LIFE[kind];
  if (age < 0 || age > life) return [];
  if (reduced) return [{ x, y, r: BURST_STILL_RADIUS, a: BURST_STILL_ALPHA, color: spec.palette[0]?.color ?? 0, shape: spec.shapes[0] ?? element }];
  const salt = SALT[element] + (kind === 'fizzle' ? 50 : 0);
  const n = burstCount(element, kind);
  const u = age / life;
  const out01 = 1 - (1 - u) * (1 - u);
  const scale = kind === 'pickup' ? 1 : FIZZLE_THROW_SCALE;
  const out: BurstShard[] = [];
  for (let i = 0; i < n; i++) {
    const k = i + seed * 64;
    const [dx, dy] = DIRS[Math.floor(hash01(k, salt + 1) * 8) % 8] ?? [1, 0];
    const skew = (hash01(k, salt + 2) - 0.5) * 0.9;
    const dist = lerp(spec.throwMin, spec.throwMax, hash01(k, salt + 3)) * scale;
    out.push({
      x: x + (dx - dy * skew) * dist * out01,
      y: y + (dy + dx * skew) * dist * out01 + 0.5 * spec.gravity * age * age * (kind === 'fizzle' ? 2 : 1),
      r: lerp(spec.radiusMin, spec.radiusMax, hash01(k, salt + 4)),
      a: BURST_ALPHA * (1 - u * u * u),
      color: pickColor(spec, hash01(k, salt + 5)),
      shape: spec.shapes[i % spec.shapes.length] ?? element,
    });
  }
  return out;
}

/** The closed outline of one shard (reuses gem-shapes), for a painter. */
export const shardOutline = (s: BurstShard): GemPoint[] => gemOutline(s.shape, s.x, s.y, s.r);
