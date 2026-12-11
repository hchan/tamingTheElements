import { hash01 } from './grim-fx';

/**
 * Wispera "fearful storm" look (ideas/done/wispera-fearful-lightning-slice.md): crackling lightning and a darker glow layered on
 * the ORIGINAL blue burst (never a new creature). This slice is the data and geometry only: bolt polylines from the burst core
 * to a stormy edge, built from integer hashes (no Math.random, no trig), so a still frame stays still and reduced motion is
 * exactly static. Nothing renders it yet; `WISPERA_STORM_ENABLED` stays false until the side-by-side gate is passed.
 */
export const WISPERA_STORM_ENABLED = false;

export interface StormLook {
  /** Bolts per burst. */
  readonly bolts: number;
  /** Segments per bolt. */
  readonly segments: number;
  /** Max sideways kink per segment, as a share of the segment length (0..1). */
  readonly jitter: number;
  /** Bolt and glow colours (0xRRGGBB): pale-blue core, deep storm-blue halo, darker menacing glow. */
  readonly core: number;
  readonly halo: number;
  readonly dark: number;
  /** Ticks a bolt flash lives and how many ticks apart bolts re-strike. */
  readonly flashTicks: number;
  readonly strikeEvery: number;
}

export const WISPERA_STORM: StormLook = {
  bolts: 5,
  segments: 6,
  jitter: 0.45,
  core: 0xe8f4ff,
  halo: 0x3a6cff,
  dark: 0x141a3c,
  flashTicks: 6,
  strikeEvery: 24,
};

export interface Pt {
  readonly x: number;
  readonly y: number;
}

/** Eight compass directions, integer-scaled by 1000 so no trig is needed. */
const DIRS: readonly Pt[] = [
  { x: 1000, y: 0 },
  { x: 707, y: 707 },
  { x: 0, y: 1000 },
  { x: -707, y: 707 },
  { x: -1000, y: 0 },
  { x: -707, y: -707 },
  { x: 0, y: -1000 },
  { x: 707, y: -707 },
];

/**
 * One strike: `look.bolts` jagged polylines (each `segments + 1` points) from (cx, cy) outward to about `radius`. `strike` is the
 * strike index (tick / strikeEvery), so each re-strike has a fresh shape; the same inputs always give the same points.
 */
export function stormBolts(cx: number, cy: number, radius: number, strike: number, look: StormLook = WISPERA_STORM): Pt[][] {
  const out: Pt[][] = [];
  for (let b = 0; b < look.bolts; b++) {
    const seed = strike * 131 + b * 17;
    const d = DIRS[(b * 3 + Math.floor(hash01(seed, 1) * 8)) % 8] as Pt;
    const px = -d.y / 1000;
    const py = d.x / 1000;
    const step = radius / look.segments;
    const pts: Pt[] = [{ x: cx, y: cy }];
    for (let s = 1; s <= look.segments; s++) {
      const kink = (hash01(seed + s, 2) - 0.5) * 2 * look.jitter * step;
      const along = step * s;
      pts.push({ x: cx + (d.x / 1000) * along + px * kink, y: cy + (d.y / 1000) * along + py * kink });
    }
    out.push(pts);
  }
  return out;
}

/** 1 at the strike tick, fading linearly to 0 after `flashTicks`; 0 while the storm is off or between strikes. */
export function stormFlash(tick: number, look: StormLook = WISPERA_STORM, enabled: boolean = WISPERA_STORM_ENABLED): number {
  if (!enabled || tick < 0) return 0;
  const into = tick % look.strikeEvery;
  return into >= look.flashTicks ? 0 : 1 - into / look.flashTicks;
}
