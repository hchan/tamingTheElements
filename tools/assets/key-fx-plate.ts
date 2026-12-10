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

function main(argv: string[]): void {
  const [src, dst, w, h, ...rest] = argv;
  if (!src || !dst || !w || !h) throw new Error('usage: key-fx-plate.ts <src.png> <out.png> <outW> <outH> [--crop x,y,w,h] [--lo N] [--hi N] [--erode N]');
  const opt: KeyOpts = {};
  for (let i = 0; i < rest.length; i += 2) {
    const v = rest[i + 1] ?? '';
    if (rest[i] === '--crop') opt.crop = v.split(',').map(Number) as [number, number, number, number];
    else if (rest[i] === '--lo') opt.lo = Number(v);
    else if (rest[i] === '--hi') opt.hi = Number(v);
    else if (rest[i] === '--erode') opt.erode = Number(v);
    else throw new Error(`unknown option ${rest[i]}`);
  }
  writeFileSync(dst, keyPlate(readFileSync(src), Number(w), Number(h), opt));
}
if (process.argv[1]?.endsWith('key-fx-plate.ts')) main(process.argv.slice(2));
