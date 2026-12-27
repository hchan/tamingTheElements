import type { Element } from '@core/index';
import { QUAKE_PX, STRIP_LONG, STRIP_WIDE, beamPainter, quakePainter, scatter, stamp, tidePainter, vortexPainter, type Grain, type Painter, type Pixels, type Stamp } from './super-area-paint';

/** Which painting a super's area uses: each texture is one of these for one element, facing and frame. */
export type PictureKind = 'beam' | 'wisp' | 'tide' | 'vortex' | 'quake';

/** The debris strips among the sprites already loaded whose frames are stamped into beams, tides and quakes (8 frames each). */
export const DEBRIS: Readonly<Partial<Record<Element, string>>> = { fire: 'sprite:cinderSprayLoop', earth: 'sprite:hurlRockLoop' };
const DEBRIS_FRAMES = 8;

function frameOf(strip: Pixels, n: number): Pixels {
  const w = Math.floor(strip.w / DEBRIS_FRAMES);
  const data = new Uint8ClampedArray(w * strip.h * 4);
  for (let y = 0; y < strip.h; y++) data.set(strip.data.subarray((y * strip.w + n * w) * 4, (y * strip.w + (n + 1) * w) * 4), y * w * 4);
  return { data, w, h: strip.h };
}

/** Turns a picture painted going +x to the cast's facing (dir8, cardinal): mirrored for left, turned for down and up. */
export function orient(p: Pixels, dir: number): Pixels {
  if (dir !== 2 && dir !== 4 && dir !== 6) return p;
  const turned = dir !== 4;
  const w = turned ? p.h : p.w;
  const h = turned ? p.w : p.h;
  const from = new Uint32Array(p.data.buffer, p.data.byteOffset, p.w * p.h);
  const data = new Uint8ClampedArray(w * h * 4);
  const to = new Uint32Array(data.buffer);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = turned ? (dir === 2 ? p.w - 1 - y : y) : p.w - 1 - x;
      const sy = turned ? x : y;
      to[y * w + x] = from[sy * p.w + sx] ?? 0;
    }
  }
  return { data, w, h };
}

/** `count` stamps spread over a `w` by `h` picture, the same every time. */
function spread(count: number, seed: number, place: (a: number, b: number) => Stamp): Stamp[] {
  return Array.from({ length: count }, (_, i) => place(scatter(i, seed), scatter(i, seed + 1)));
}

function stampsOf(kind: PictureKind): Stamp[] {
  if (kind === 'beam') return spread(16, 11, (a, b) => ({ x: a * STRIP_LONG, y: STRIP_WIDE * (0.22 + 0.56 * b), size: 40 + 30 * scatter(Math.floor(a * 99), 5), alpha: 0.75 }));
  if (kind === 'tide') return spread(10, 21, (a, b) => ({ x: STRIP_WIDE * (0.45 + 0.35 * b), y: a * STRIP_LONG, size: 34 + 24 * b, alpha: 0.6 }));
  if (kind !== 'quake') return [];
  // Rubble thrown out to the ring.
  return Array.from({ length: 26 }, (_, i) => {
    const way = ((i + scatter(i, 31) * 0.8) / 26) * Math.PI * 2;
    const out = 0.62 + 0.18 * scatter(i, 32);
    const box = (Math.abs(Math.cos(way)) ** 6 + Math.abs(Math.sin(way)) ** 6) ** (1 / 6);
    const r = (QUAKE_PX / 2) * (out / box);
    return { x: QUAKE_PX / 2 + Math.cos(way) * r, y: QUAKE_PX / 2 + Math.sin(way) * r, size: 24 + 34 * scatter(i, 33) ** 2, alpha: 0.95 };
  });
}

/**
 * Rows each slice of a paint covers: a slice is all the painting one frame does ahead of need. In Node one takes about 5 ms
 * once its painter is warm and about 16 ms the first time.
 */
const SLICE_ROWS: Readonly<Record<PictureKind, number>> = { beam: 40, wisp: 40, tide: 128, vortex: 96, quake: 24 };
/** Debris stamps blended in one slice. */
const SLICE_STAMPS = 8;

/** True for the pictures that look the same whichever way the caster faces. */
export const unturned = (kind: PictureKind): boolean => kind === 'vortex' || kind === 'quake';

/** A picture painted going +x (`orient` turns it), a slice at a time. */
export interface Painting {
  readonly pixels: Pixels;
  /** Does the next slice; true once the picture is finished. */
  step(): boolean;
}

function painterOf(kind: PictureKind, element: Element, frame: number, grain: Grain): Painter {
  if (kind === 'vortex') return vortexPainter(grain, element, frame);
  if (kind === 'quake') return quakePainter(grain, element);
  return kind === 'tide' ? tidePainter(grain, element) : beamPainter(grain, element, kind === 'wisp');
}

/** Starts a picture. `debris` is the element's strip, when its sprite is loaded. */
export function painting(kind: PictureKind, element: Element, frame: number, grain: Grain, debris: Pixels | undefined): Painting {
  const { out, rows } = painterOf(kind, element, frame, grain);
  const strip = DEBRIS[element] && kind !== 'wisp' ? debris : undefined;
  const stamps = strip ? stampsOf(kind) : [];
  const loop = kind === 'beam' ? 'x' : kind === 'tide' ? 'y' : 'none';
  let row = 0;
  let stamped = 0;
  return {
    pixels: out,
    step(): boolean {
      if (row < out.h) {
        rows(row, Math.min(out.h, row + SLICE_ROWS[kind]));
        row += SLICE_ROWS[kind];
      } else if (strip) {
        for (const end = Math.min(stamps.length, stamped + SLICE_STAMPS); stamped < end; stamped++) {
          stamp(out, frameOf(strip, stamped % DEBRIS_FRAMES), element, [stamps[stamped] as Stamp], loop);
        }
      }
      return row >= out.h && stamped >= stamps.length;
    },
  };
}

/** The finished picture, painted in one go. */
export function picture(kind: PictureKind, element: Element, dir: number, frame: number, grain: Grain, debris: Pixels | undefined): Pixels {
  const p = painting(kind, element, frame, grain, debris);
  while (!p.step());
  return unturned(kind) ? p.pixels : orient(p.pixels, dir);
}
