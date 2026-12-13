// Keys an AI-generated fx plate (subject on a near-black background) into a small RGBA sprite.
// Usage: pnpm exec tsx tools/assets/key-fx-plate.ts <src.png> <out.png> <outW> <outH> [--crop x,y,w,h] [--lo N] [--hi N] [--erode N]
//   1. crop (source pixels), 2. alpha = smoothstep(lo, hi, max(r,g,b)), 3. erode alpha (3x3 min, N times),
//   4. area-average downscale in premultiplied space, 5. un-premultiply (no dark halo). Deterministic, no dependencies.
// Used for icicles.png and water.png, see tools/assets/fx-gen/license.txt and tools/assets/fx-gen/provenance/icicles-water-fx/.
import { readFileSync, writeFileSync } from 'node:fs';
import { decodePng, encodePng } from './png-lite';

export interface KeyOpts {
  crop?: [number, number, number, number];
  lo?: number;
  hi?: number;
  erode?: number;
}

export function keyPlate(buf: Uint8Array, outW: number, outH: number, o: KeyOpts = {}): Uint8Array {
  const src = decodePng(buf);
  const [cx, cy, cw, ch] = o.crop ?? [0, 0, src.width, src.height];
  if (cx + cw > src.width || cy + ch > src.height)
    throw new Error(`--crop ${cx},${cy},${cw},${ch} exceeds source ${src.width}x${src.height}`);
  const lo = o.lo ?? 14;
  const hi = o.hi ?? 60;
  const a = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const i = ((cy + y) * src.width + cx + x) * 4;
      const m = Math.max(src.data[i] ?? 0, src.data[i + 1] ?? 0, src.data[i + 2] ?? 0);
      const t = Math.min(1, Math.max(0, (m - lo) / (hi - lo)));
      a[y * cw + x] = t * t * (3 - 2 * t);
    }
  let cur = a;
  for (let n = 0; n < (o.erode ?? 0); n++) {
    const nxt = new Float32Array(cw * ch);
    for (let y = 0; y < ch; y++)
      for (let x = 0; x < cw; x++) {
        let m = 1;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const yy = Math.min(ch - 1, Math.max(0, y + dy));
            const xx = Math.min(cw - 1, Math.max(0, x + dx));
            m = Math.min(m, cur[yy * cw + xx] ?? 0);
          }
        nxt[y * cw + x] = m;
      }
    cur = nxt;
  }
  const out = new Uint8Array(outW * outH * 4);
  for (let oy = 0; oy < outH; oy++)
    for (let ox = 0; ox < outW; ox++) {
      const x0 = (ox * cw) / outW, x1 = ((ox + 1) * cw) / outW, y0 = (oy * ch) / outH, y1 = ((oy + 1) * ch) / outH;
      let sr = 0, sg = 0, sb = 0, sa = 0, sw = 0;
      for (let y = Math.floor(y0); y < Math.ceil(y1); y++)
        for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
          const w = (Math.min(x + 1, x1) - Math.max(x, x0)) * (Math.min(y + 1, y1) - Math.max(y, y0));
          const al = cur[y * cw + x] ?? 0;
          const i = ((cy + y) * src.width + cx + x) * 4;
          sr += w * al * (src.data[i] ?? 0);
          sg += w * al * (src.data[i + 1] ?? 0);
          sb += w * al * (src.data[i + 2] ?? 0);
          sa += w * al;
          sw += w;
        }
      const o4 = (oy * outW + ox) * 4;
      const alpha = sa / sw;
      if (sa > 0) {
        out[o4] = Math.min(255, Math.round(sr / sa));
        out[o4 + 1] = Math.min(255, Math.round(sg / sa));
        out[o4 + 2] = Math.min(255, Math.round(sb / sa));
      }
      out[o4 + 3] = Math.round(alpha * 255);
    }
  return encodePng({ width: outW, height: outH, data: out });
}

const USAGE = 'usage: key-fx-plate.ts <src.png> <out.png> <outW> <outH> [--crop x,y,w,h] [--lo N] [--hi N] [--erode N]';

function int(s: string | undefined, what: string): number {
  if (s === undefined || !/^\d+$/.test(s)) throw new Error(`${what} must be a non-negative integer, got ${JSON.stringify(s)}`);
  return Number(s);
}

export interface KeyArgs {
  src: string;
  dst: string;
  outW: number;
  outH: number;
  opt: KeyOpts;
}

/** Strict argv parser: throws on any malformed value. */
export function parseKeyArgs(argv: string[]): KeyArgs {
  const [src, dst, w, h, ...rest] = argv;
  if (!src || !dst) throw new Error(USAGE);
  const outW = int(w, 'outW');
  const outH = int(h, 'outH');
  if (outW < 1 || outH < 1) throw new Error('outW and outH must be at least 1');
  const opt: KeyOpts = {};
  for (let i = 0; i < rest.length; i += 2) {
    const flag = rest[i];
    const v = rest[i + 1];
    if (flag === '--crop') {
      const parts = (v ?? '').split(',');
      if (parts.length !== 4) throw new Error('--crop needs exactly 4 integers x,y,w,h');
      const c = parts.map((p) => int(p, '--crop value'));
      if ((c[2] ?? 0) < 1 || (c[3] ?? 0) < 1) throw new Error('--crop w and h must be at least 1');
      opt.crop = c as [number, number, number, number];
    } else if (flag === '--lo') opt.lo = int(v, '--lo');
    else if (flag === '--hi') opt.hi = int(v, '--hi');
    else if (flag === '--erode') opt.erode = int(v, '--erode');
    else throw new Error(`unknown option ${flag}`);
  }
  if ((opt.lo ?? 14) >= (opt.hi ?? 60)) throw new Error('--lo must be less than --hi');
  return { src, dst, outW, outH, opt };
}

function main(argv: string[]): void {
  let args: KeyArgs;
  try {
    args = parseKeyArgs(argv);
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    process.exit(2);
  }
  let png: Uint8Array;
  try {
    png = keyPlate(readFileSync(args.src), args.outW, args.outH, args.opt);
  } catch (e) {
    console.error(`${(e as Error).message}\n${USAGE}`);
    process.exit(2);
  }
  try {
    writeFileSync(args.dst, png);
  } catch (e) {
    console.error(`error: cannot write ${args.dst}: ${(e as Error).message}`);
    process.exit(2);
  }
}
if (process.argv[1]?.endsWith('key-fx-plate.ts')) main(process.argv.slice(2));
