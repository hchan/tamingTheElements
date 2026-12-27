import type { Element } from '@core/index';
import { QUAKE_PX, STRIP_LONG, STRIP_WIDE, paintBeam, paintQuake, paintTide, paintVortex, scatter, stamp, type Grain, type Pixels, type Stamp } from './super-area-paint';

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

/** The finished picture. `debris` is the element's strip, when its sprite is loaded. */
export function picture(kind: PictureKind, element: Element, dir: number, frame: number, grain: Grain, debris: Pixels | undefined): Pixels {
  if (kind === 'vortex') return paintVortex(grain, element, frame);
  const painted = kind === 'quake' ? paintQuake(grain, element)
    : kind === 'tide' ? paintTide(grain, element)
      : paintBeam(grain, element, kind === 'wisp');
  if (debris && DEBRIS[element] && kind !== 'wisp') {
    const loop = kind === 'beam' ? 'x' : kind === 'tide' ? 'y' : 'none';
    stampsOf(kind).forEach((s, i) => { stamp(painted, frameOf(debris, i % DEBRIS_FRAMES), element, [s], loop); });
  }
  return kind === 'quake' ? painted : orient(painted, dir);
}
