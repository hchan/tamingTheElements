import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { keyPlate } from '../../tools/assets/key-fx-plate';
import { decodePng } from '../../tools/assets/png-lite';

const ROOT = resolve(import.meta.dirname, '../..');
const PROV = 'tools/assets/fx-gen/provenance/icicles-water-fx';
const rd = (p: string): Uint8Array => readFileSync(resolve(ROOT, p));

const CASES = [
  { name: 'icicles', w: 80, h: 42, src: 'fx_iciclesBody_r10_65002_1536x512.png', opt: { crop: [310, 30, 916, 482] as [number, number, number, number], erode: 1 } },
  { name: 'water', w: 80, h: 80, src: 'fx_water_i2i_a_64001_d0.7.png', opt: { crop: [40, 40, 940, 940] as [number, number, number, number], lo: 10, hi: 40, erode: 1 } },
];

describe('icicles and water fx art (tools/assets/key-fx-plate.ts)', () => {
  for (const c of CASES) {
    it(`${c.name}.png has the manifest size, real transparency, and is the keyed approved plate`, () => {
      const shipped = rd(`public/assets/img/fx/${c.name}.png`);
      const im = decodePng(shipped);
      expect([im.width, im.height]).toEqual([c.w, c.h]);
      let transparent = 0;
      let opaque = 0;
      for (let i = 3; i < im.data.length; i += 4) {
        if (im.data[i] === 0) transparent++;
        else if (im.data[i] === 255) opaque++;
      }
      expect(opaque, 'has visible pixels').toBeGreaterThan(im.width * im.height * 0.2);
      if (c.name === 'water') expect(transparent, 'water has a transparent background').toBeGreaterThan(im.width * im.height * 0.2);
      const regenerated = keyPlate(rd(`${PROV}/${c.src}`), c.w, c.h, c.opt);
      expect(Buffer.from(regenerated).equals(Buffer.from(shipped)), 'shipped file is the script output').toBe(true);
      const approval = JSON.parse(readFileSync(resolve(ROOT, `${PROV}/approval.json`), 'utf8')) as Record<string, { approved: string; reviewer: string }>;
      expect(approval[c.name]).toMatchObject({ approved: c.src, reviewer: 'art-director' });
    });
  }
});
