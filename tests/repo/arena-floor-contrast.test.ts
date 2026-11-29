import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

/**
 * public/assets/img/arenafloor.png is a 1920 x 2144 8-bit palette atlas: one 1920 x 536 floor per stage, rows in stage order
 * (tools/assets/stage-gen/arena-floor.py). Hero sprites must stay readable on every floor, so a regeneration must not wash
 * one out. The numbers below are MEASUREMENTS (mean of R, G, B over each floor, 2026-11-28) with a tolerance; update them on
 * purpose when a floor is redrawn. The fire floor is only capped from above (darker lava, hero contrast).
 */
const W = 1920;
const FLOOR_H = 536;
const STAGES = ['fire', 'water', 'earth', 'air'] as const;
type Stage = (typeof STAGES)[number];
/** Measured mean RGB per floor (2026-11-28). Fire 27.6 is the darker lava floor (a066ec097). */
const MEASURED_MEAN: Record<Stage, number> = { fire: 27.6, water: 94.6, earth: 58.8, air: 112.0 };
const TOLERANCE = 5;
/** Fire is only capped from above, tighter than the others: measured + 2. */
const FIRE_CAP_MARGIN = 2;

/** Mean (R+G+B)/3 per floor. Tiny decoder: 8-bit colormap, non-interlaced. */
function floorMeans(buf: Buffer): number[] {
  let pos = 8;
  let height = 0;
  let plte: Uint8Array = new Uint8Array(0);
  const idat: Buffer[] = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      expect(body.readUInt32BE(0)).toBe(W);
      height = body.readUInt32BE(4);
      expect([body[8], body[9], body[12]]).toEqual([8, 3, 0]);
    } else if (type === 'PLTE') plte = body;
    else if (type === 'IDAT') idat.push(body);
    pos += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const px = new Uint8Array(W * height);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (W + 1)] ?? 0;
    for (let x = 0; x < W; x++) {
      const v = raw[y * (W + 1) + 1 + x] ?? 0;
      const a = x > 0 ? (px[y * W + x - 1] ?? 0) : 0;
      const b = y > 0 ? (px[(y - 1) * W + x] ?? 0) : 0;
      const c = x > 0 && y > 0 ? (px[(y - 1) * W + x - 1] ?? 0) : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = b;
      else if (f === 3) p = (a + b) >> 1;
      else if (f === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * W + x] = (v + p) & 255;
    }
  }
  return STAGES.map((_, s) => {
    let sum = 0;
    for (let i = s * FLOOR_H * W; i < (s + 1) * FLOOR_H * W; i++) {
      const k = (px[i] ?? 0) * 3;
      sum += (plte[k] ?? 0) + (plte[k + 1] ?? 0) + (plte[k + 2] ?? 0);
    }
    return sum / (3 * FLOOR_H * W);
  });
}

describe('arena floor contrast', () => {
  const means = floorMeans(readFileSync(resolve(import.meta.dirname, '../../public/assets/img/arenafloor.png')));
  STAGES.forEach((stage, i) => {
    it(`${stage} floor mean stays within ${String(stage === 'fire' ? FIRE_CAP_MARGIN : TOLERANCE)} of its measurement`, () => {
      const m = means[i] ?? -1;
      const want = MEASURED_MEAN[stage];
      expect(m, `${stage} mean ${m.toFixed(1)}`).toBeLessThanOrEqual(want + (stage === 'fire' ? FIRE_CAP_MARGIN : TOLERANCE));
      if (stage !== 'fire') expect(m, `${stage} mean ${m.toFixed(1)}`).toBeGreaterThanOrEqual(want - TOLERANCE);
    });
  });
});
