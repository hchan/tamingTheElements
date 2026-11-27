// Rig baker: public constants and the rig.json types (split from bake-rig.ts; pure move).
import type { Image } from './png-lite';
import { DIRS, MIRROR_OF, type Action, type Dir } from './sheet-spec';

export const RIGS_DIR = 'imgWorkArea/rigs';
export const LOCK_NAME = 'bake.lock.json';
/** Bump when the bake algorithm changes: every lock goes stale. */
export const BAKE_VERSION = 1;
/** Directions a rig may author (W, SW, NW are mirrored at runtime by resolveRow). */
export const BAKE_DIRS: readonly Dir[] = DIRS.filter((d) => MIRROR_OF[d] === undefined);

export type Pt = readonly [number, number];
export interface PartView {
  readonly png?: string;
  /** Pivot in part-image pixels (0,0 = top-left corner of the image). */
  readonly pivot?: Pt;
  /** Pivot position in the parent's pivot space, or in the 80x80 frame for a root part. */
  readonly at?: Pt;
  /** Draw order (low first; ties keep the declaration order). */
  readonly z?: number;
  readonly hide?: boolean;
}
/**
 * A skin mesh over a part image (ss2 only): vertices on a `grid` of [columns, rows] every `step` image px from the top-left
 * corner (it must cover the image), and per vertex one Q8 weight per entry of `bones` (vertex-major; each vertex sums to 256 with
 * at most 3 non-zero). `dw` (one 0..256 value per vertex) scales the part's deformers.
 * Instead of `grid`/`step` a skin may be a free-form mesh: `verts` (flat [x0, y0, x1, y1, ...] in part image px, inside the image)
 * and `tris` (flat vertex-index triples, drawn in list order). `w` and `dw` are then indexed by vertex. Two vertices at the same
 * position with different weights are legal and make a seam: the triangles on each side move independently. Every triangle edge
 * is at most MAX_STEP px in the image (keeps the raster products below 2^53) and no triangle is degenerate.
 */
export interface Skin {
  readonly grid?: Pt;
  readonly step?: number;
  readonly verts?: readonly number[];
  readonly tris?: readonly number[];
  readonly bones: readonly string[];
  readonly w: readonly number[];
  readonly dw?: readonly number[];
}
/** A bone of a part (ss2 only): `head` (part image px) is its joint; child bones and `bone`-attached parts follow it. */
export interface RigBone {
  readonly id: string;
  readonly part: string;
  readonly parent?: string;
  readonly head: Pt;
}
export interface RigPart extends PartView {
  readonly id: string;
  readonly parent?: string;
  /** Rigidly follows this bone of the parent part (ss2 only); `at` stays in the parent's pivot space. */
  readonly bone?: string;
  readonly skin?: Skin;
  /** `add`: the part adds light (glows; ss2 only). */
  readonly blend?: 'add';
  /** Per-direction overrides (other art, pivot, position, order, hidden). */
  readonly views?: Readonly<Partial<Record<Dir, PartView>>>;
}
export const CHANNELS = ['rot', 'dx', 'dy', 'sx', 'sy'] as const;
export type Channel = (typeof CHANNELS)[number];
/** ss2-only part channels: alpha 0..256 (default 256) and bright 0..512 (default 256). */
export const LIGHT_CHANNELS = ['alpha', 'bright'] as const;
export type LightChannel = (typeof LIGHT_CHANNELS)[number];
/** A travelling sine offset along `axis` (px); its phase runs along the other axis and advances `phasePerFrame` degrees a frame. */
export interface Wave {
  readonly axis: 'x' | 'y';
  readonly ampPx: number;
  readonly wavelengthPx: number;
  readonly phasePerFrame: number;
  readonly phase?: number;
}
/** Integer value noise on a lattice of `cellPx`, a fresh field every frame. */
export interface Noise {
  readonly ampPx: number;
  readonly cellPx: number;
  readonly seed: number;
}
export interface Deform {
  readonly wave?: Wave;
  readonly noise?: Noise;
}
export interface RigAction {
  /** Key count (the sheet spec's frames for the action); the curves hold one value per key. */
  readonly frames: number;
  /**
   * Sub-frames per key, 1..4 (default 1): the baker outputs `frames * sub` frames, frame f sampling position f / sub, so frame j * sub
   * is key j byte for byte. 1 takes today's code path unchanged.
   */
  readonly sub?: number;
  /** Subset of the rig's `dirs` this action is baked for (default: all of them), e.g. `["E"]` for a row only one facing shows. */
  readonly dirs?: readonly Dir[];
  /**
   * part or bone id -> channel -> one integer per frame: rot degrees clockwise, dx/dy pixels (art pixels with `res`), sx/sy percent
   * (default 100); parts of ss2 rigs also take alpha and bright.
   */
  readonly curves?: Readonly<Record<string, Readonly<Partial<Record<Channel | LightChannel, readonly number[]>>>>>;
  /** part id -> deformers (ss2 only). */
  readonly deform?: Readonly<Record<string, Deform>>;
}
export type Offset = Readonly<Partial<Record<Channel, number>>>;
export interface RigJson {
  readonly extends?: string;
  /** `portrait`: built by tools/assets/portrait-rig from a painted portrait (the old rig-gen scripts refuse to overwrite it). */
  readonly source?: 'portrait';
  /** Square output frame size in px (default FRAME). */
  readonly frame?: number;
  /** `ss2`: the smooth supersampled render (default `nearest`). */
  readonly sample?: 'nearest' | 'ss2';
  /** Art pixels per frame pixel (ss2 only, default 1): `at`, `head`, dx and dy are in art pixels. */
  readonly res?: 1 | 2;
  /** The frame rect [x, y, w, h] that maps onto the sim's visual box; baked to <rig>/box.json for the packer. */
  readonly box?: readonly [number, number, number, number];
  readonly dirs?: readonly Dir[];
  /** Static per-direction offsets by part or bone id (ss2 only): rot, dx, dy add to the curves; sx, sy multiply (percent). */
  readonly dirOffsets?: Readonly<Partial<Record<Dir, Readonly<Record<string, Offset>>>>>;
  readonly parts?: readonly RigPart[];
  readonly bones?: readonly RigBone[];
  readonly actions?: Readonly<Partial<Record<Action, RigAction>>>;
}

export interface Placed {
  readonly part: RigPart;
  readonly img: Image;
  readonly pivot: Pt;
  readonly at: Pt;
  readonly z: number;
  readonly hide: boolean;
}
