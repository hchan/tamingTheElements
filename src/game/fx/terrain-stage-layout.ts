/**
 * Pure numbers of the Arcade stage backdrop (view only): the atlas layout `public/assets/img/stagebg.png` (written by
 * tools/assets/stage-gen/stagebg.py, which keeps the same constants) and the parallax and animation maths. No Phaser here.
 */

export { PAINT_TEXTURE, PAINT_URL, STAGE_TEXTURE, STAGE_URL } from '../scenes/launch';

export const ATLAS_W = 2400;
export const FAR_H = 500;
export const CROWD_H = 128;
export const CROWD_FRAMES = 3;
export const FLY_W = 64;
export const FLY_H = 40;
export const CROWD_Y0 = 4 * FAR_H;
export const FLY_Y0 = CROWD_Y0 + 4 * CROWD_FRAMES * CROWD_H;
export const ATLAS_H = FLY_Y0 + FLY_H;

/** The world (Arcade playfield is 1920 wide) and where the backdrop sits: its bottom edge is the wall above the floor. */
export const WORLD_W = 1920;
/** World y of the wall: the tile floor starts here (terrain-floor.ts), the fighters' playfield a little below. */
export const WALL_Y = 184;
/** Parallax: the share of the camera's pan each layer follows (the world itself follows 1). */
export const FAR_FACTOR = 0.4;
export const FLY_FACTOR = 0.5;
export const CROWD_FACTOR = 0.7;

/** Atlas frame names. `stage` is 1 fire .. 4 air. */
export const farFrame = (stage: number): string => `far:${String(stage)}`;
export const crowdFrame = (stage: number, k: number): string => `crowd:${String(stage)}:${String(k)}`;
export const flyFrame = (stage: number, k: number): string => `fly:${String(stage)}:${String(k)}`;

export interface FrameRect {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Every frame of the atlas, in stage order. */
export function atlasFrames(): FrameRect[] {
  const out: FrameRect[] = [];
  for (let s = 1; s <= 4; s++) {
    out.push({ name: farFrame(s), x: 0, y: (s - 1) * FAR_H, w: ATLAS_W, h: FAR_H });
    for (let k = 0; k < CROWD_FRAMES; k++) out.push({ name: crowdFrame(s, k), x: 0, y: CROWD_Y0 + ((s - 1) * CROWD_FRAMES + k) * CROWD_H, w: ATLAS_W, h: CROWD_H });
    for (let k = 0; k < 2; k++) out.push({ name: flyFrame(s, k), x: ((s - 1) * 2 + k) * FLY_W, y: FLY_Y0, w: FLY_W, h: FLY_H });
  }
  return out;
}

/** Left edge of a layer in world px for a camera centred on `centerX`: it follows `factor` of the pan (centre 960 = rest). */
export function layerX(centerX: number, factor: number): number {
  return (WORLD_W - ATLAS_W) / 2 + (1 - factor) * (centerX - WORLD_W / 2);
}

/** The crowd's frame at `ms` of view time (about 5 cheers a second, twice that while roused); 0 when still. */
export function crowdIndex(ms: number, still: boolean, roused = false): number {
  return still ? 0 : Math.floor(ms / (roused ? 100 : 200)) % CROWD_FRAMES;
}

/** How long the crowd stays roused by a hit, a super and a KO (view ms), and how far it hops (px, peak). */
export const ROUSE_MS = { hit: 260, super: 1000, ko: 2400 } as const;
export const ROUSE_HOP = { hit: 3, super: 6, ko: 10 } as const;
export type RouseKind = keyof typeof ROUSE_MS;

/** The crowd's hop in px (upwards, 0 at rest) `age` ms after a `kind` event: a decaying bounce; 0 when still or over. */
export function crowdHop(age: number, kind: RouseKind, still: boolean): number {
  if (still || age < 0 || age >= ROUSE_MS[kind]) return 0;
  const k = 1 - age / ROUSE_MS[kind];
  return Math.round(ROUSE_HOP[kind] * k * Math.abs(((age / 120) % 2) - 1));
}

/** A drifter's offset along the layer in px (wrapping over the atlas width plus its own size); fixed when still. */
export function flyOffset(ms: number, which: number, still: boolean): number {
  const span = ATLAS_W + FLY_W;
  const start = (which * 1100 + 300) % span;
  return still ? start : (start + (ms / 1000) * (26 + which * 9)) % span - FLY_W;
}

/** The drifter's wing frame (flaps about 3 times a second); 0 when still. */
export function flyIndex(ms: number, which: number, still: boolean): number {
  return still ? 0 : Math.floor(ms / 170 + which) % 2;
}

/**
 * The stage foreground (view only): natural terrain tufts along the arena's bottom edge, in front of the world. Pure numbers:
 * where each tuft stands, how big it is and how it leans. Drawn once per stage by terrain-stage.ts; no buildings, only
 * shards (fire), reeds (water), rocks with grass (earth) and wind-bent grass (air). Stage order as STAGE_ELEMENTS.
 */
export const FG_COUNT = 22;
export const FG_FACTOR = 1.25;
/** World y of the foreground's baseline (the Hud ability bar starts at 640 of the 720 high canvas) and its tallest tuft. */
export const FG_BASE_Y = 640;
export const FG_MAX_H = 44;
/** The span the tufts cover in world px: wide enough for the pan at `FG_FACTOR`. */
export const FG_SPAN = WORLD_W + 600;
/** Base and lit colour per stage (index stage - 1). */
export const FG_COLORS: readonly (readonly [number, number])[] = [
  [0x2a1410, 0x7a2a12], // fire: dark basalt shards with a dull ember side
  [0x16343a, 0x2f6a5c], // water: reeds
  [0x2b2a14, 0x5f6b2a], // earth: grass and stones
  [0x3a4a58, 0x7e96a8], // air: wind-bent pale grass
];

export interface FgTuft {
  /** Left of the tuft in world px, relative to the layer's origin. */
  readonly x: number;
  readonly w: number;
  readonly h: number;
  /** Sideways lean of the tip in px (negative left). */
  readonly lean: number;
  /** 0 base colour, 1 lit side. */
  readonly tone: 0 | 1;
}

/** A small integer hash (no Math.random): the same inputs always give the same tuft. */
function mix(a: number, b: number): number {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
}

/** The foreground tufts of `stage` (1 fire, 2 water, 3 earth, 4 air; anything else gives none), evenly spread with jitter. */
export function foregroundTufts(stage: number): FgTuft[] {
  if (!Number.isInteger(stage) || stage < 1 || stage > 4) return [];
  const out: FgTuft[] = [];
  const step = FG_SPAN / FG_COUNT;
  for (let i = 0; i < FG_COUNT; i++) {
    const a = mix(stage, i);
    const b = mix(i, stage * 31);
    const rock = stage === 3 && i % 5 === 0;
    const h = rock ? 14 + (a % 8) : 16 + (a % (FG_MAX_H - 15));
    const w = rock ? 26 + (b % 14) : stage === 1 ? 14 + (b % 10) : 6 + (b % 8);
    const lean = stage === 4 ? 6 + (b % 8) : rock ? 0 : (b % 9) - 4;
    out.push({ x: Math.round(i * step + (a % Math.round(step))) - 300, w, h, lean, tone: ((a >>> 8) & 1) as 0 | 1 });
  }
  return out;
}

/** The foreground layer's left edge in world px for a camera centred on `centerX` (it follows more than the world, so it slides past). */
export function foregroundX(centerX: number): number {
  return (1 - FG_FACTOR) * (centerX - WORLD_W / 2);
}
