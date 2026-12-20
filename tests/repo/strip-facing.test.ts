import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodePng, type Image } from '../../tools/assets/png-lite';
import generated from '../../src/game/assets/sheets.generated.json' with { type: 'json' };

// Owner 2026-12-15: Nykra and Zephra (and Umbrel) looked left in the picker. The 80 px map strips feed the picker/HUD faces and nothing
// flips them, so each strip's frames must look the way its <hero>Large.png painting does (every Large looks right or head-on).
const G = 24;
/** Alpha silhouette of an image region cropped to its bounding box and box-averaged to G x G (aspect ignored): a pose fingerprint. */
const mask = (img: Image, x0: number, w: number): Float64Array => {
  let minX = w, maxX = -1, minY = img.height, maxY = -1;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < w; x++) {
    if ((img.data[(y * img.width + x0 + x) * 4 + 3] ?? 0) > 128) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  const out = new Float64Array(G * G);
  const cnt = new Float64Array(G * G);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const i = Math.min(G - 1, Math.floor(((y - minY) * G) / (maxY - minY + 1))) * G + Math.min(G - 1, Math.floor(((x - minX) * G) / (maxX - minX + 1)));
    out[i] = (out[i] ?? 0) + ((img.data[(y * img.width + x0 + x) * 4 + 3] ?? 0) > 128 ? 1 : 0);
    cnt[i] = (cnt[i] ?? 0) + 1;
  }
  return out.map((v, i) => v / Math.max(1, cnt[i] ?? 1));
};
const dist = (a: Float64Array, b: Float64Array, mirror: boolean): number => {
  let s = 0;
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) s += Math.abs((a[y * G + x] ?? 0) - (b[y * G + (mirror ? G - 1 - x : x)] ?? 0));
  return s;
};
const read = (name: string): Image => decodePng(readFileSync(`public/assets/img/map/${name}.png`));

const heroes = generated.sheets.filter((s) => s.rows.length > 0).map((s) => s.sprite).sort();

describe('map strip frame 0 looks the way its Large painting does', () => {
  for (const hero of heroes) {
    it(hero, () => {
      const large = read(`${hero}Large`);
      const strip = read(hero);
      const big = mask(large, 0, large.width);
      const f0 = mask(strip, 0, 80);
      // Not the mirror image: the mirrored comparison must not fit clearly better than the straight one.
      expect(dist(f0, big, false), `${hero} strip matches its Large painting`).toBeLessThanOrEqual(dist(f0, big, true) * 1.05);
    });
  }
});

// Owner 2026-12-19: Abyssor looked LEFT in the picker, HUD strip, menu showcase and tour select (strip and Large were both painted left, so the
// strip-vs-Large test above passed). Convention: every picker/menu painting looks right (or head-on). Reference fingerprints of the right-facing pose.
const ref = JSON.parse(readFileSync('tests/fixtures/facing/right-facing-masks.json', 'utf8')) as { masks: Record<string, number[]> };
describe('Abyssor and Umbrel face the convention direction (right) on picker, HUD, showcase and tour art', () => {
  for (const hero of ['abyssor', 'umbrel']) {
    it(hero, () => {
      const right = Float64Array.from(ref.masks[hero] ?? []);
      const img = read(`${hero}Large`);
      const large = mask(img, 0, img.width);
      const strip = mask(read(hero), 0, 80);
      expect(dist(large, right, false), `${hero}Large faces right`).toBeLessThan(dist(large, right, true));
      expect(dist(strip, right, false), `${hero} strip faces right`).toBeLessThan(dist(strip, right, true));
    });
  }
});
