// Read-only ESTIMATE of how well each hero's baked idle sprite reads against its element's stage floor.
// Run: pnpm exec tsx tools/assets/hero-floor-contrast.ts [--all-floors] [--json] [--min 1.5]
// Per hero: alpha-weighted mean relative luminance of the idle frames (body: alpha >= 128) and of the rim (opaque pixels with a
// near-transparent 4-neighbour, where pale halos sit), against the mean relative luminance of the floor of the hero's element
// (WCAG ratio (L1+0.05)/(L2+0.05)). Flat means ignore tints, shadows, weather and patchy floors: a flag asks for a real-game
// screenshot, it is not a verdict. No src/core, no sim, no art is touched.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { inflateSync } from 'node:zlib';
import { CHARACTERS } from '../../src/core/data/characters';
import { parseMin } from './hero-floor-args';
import { repoRoot as ROOT } from '../repo-root';

const FLOOR_W = 1920;
const FLOOR_H = 536;
const STAGES = ['fire', 'water', 'earth', 'air'] as const;

export interface Png {
  readonly w: number;
  readonly h: number;
  /** RGBA, 4 bytes per pixel. */
  readonly rgba: Uint8Array;
}

/** Minimal non-interlaced 8-bit decoder for colour types 3 (palette) and 6 (RGBA). */
export function decodePng(buf: Buffer): Png {
  let pos = 8;
  let w = 0;
  let h = 0;
  let ct = 0;
  let plte: Uint8Array = new Uint8Array(0);
  let trns: Uint8Array = new Uint8Array(0);
  const idat: Buffer[] = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      w = body.readUInt32BE(0);
      h = body.readUInt32BE(4);
      ct = body[9] ?? -1;
      if (body[8] !== 8 || body[12] !== 0 || (ct !== 3 && ct !== 6)) throw new Error('unsupported PNG (need 8-bit, non-interlaced, palette or RGBA)');
    } else if (type === 'PLTE') plte = body;
    else if (type === 'tRNS') trns = body;
    else if (type === 'IDAT') idat.push(body);
    pos += 12 + len;
  }
  const bpp = ct === 6 ? 4 : 1;
  const stride = w * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  const cur = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)] ?? 0;
    for (let i = 0; i < stride; i++) {
      const v = raw[y * (stride + 1) + 1 + i] ?? 0;
      const a = i >= bpp ? (cur[y * stride + i - bpp] ?? 0) : 0;
      const b = y > 0 ? (cur[(y - 1) * stride + i] ?? 0) : 0;
      const c = y > 0 && i >= bpp ? (cur[(y - 1) * stride + i - bpp] ?? 0) : 0;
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
      cur[y * stride + i] = (v + p) & 255;
    }
  }
  if (ct === 6) return { w, h, rgba: cur };
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const k = (cur[i] ?? 0) * 3;
    rgba.set([plte[k] ?? 0, plte[k + 1] ?? 0, plte[k + 2] ?? 0, trns[cur[i] ?? 0] ?? 255], i * 4);
  }
  return { w, h, rgba };
}

const lin = (c: number): number => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const lum = (r: number, g: number, b: number): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
export const ratio = (a: number, b: number): number => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export interface Floor {
  readonly mean: number;
  readonly p10: number;
  readonly p90: number;
}

export function floorStats(png: Png, stage: number): Floor {
  const ls: number[] = [];
  for (let y = stage * FLOOR_H; y < (stage + 1) * FLOOR_H; y += 2) {
    for (let x = 0; x < FLOOR_W; x += 2) {
      const o = (y * png.w + x) * 4;
      ls.push(lum(png.rgba[o] ?? 0, png.rgba[o + 1] ?? 0, png.rgba[o + 2] ?? 0));
    }
  }
  ls.sort((a, b) => a - b);
  const at = (q: number): number => ls[Math.floor(q * (ls.length - 1))] ?? 0;
  return { mean: ls.reduce((s, v) => s + v, 0) / ls.length, p10: at(0.1), p90: at(0.9) };
}

export interface SheetRow {
  readonly key: string;
  readonly frames: readonly (readonly [number, number])[];
}
export interface SheetInfo {
  readonly sprite: string;
  readonly url?: string;
  /** Absent on 80 px sheets (spec default). */
  readonly frame?: number;
  readonly rows: readonly SheetRow[];
}

/** Body and rim mean luminance over all idle frames; null when there are no opaque pixels. */
export function spriteLum(sheet: SheetInfo, png: Png): { body: number; rim: number } | null {
  let bSum = 0;
  let bN = 0;
  let rSum = 0;
  let rN = 0;
  const F = sheet.frame ?? 80;
  for (const row of sheet.rows.filter((r) => r.key.startsWith('idle/'))) {
    for (const [fx, fy] of row.frames) {
      const a = (x: number, y: number): number => (x < 0 || y < 0 || x >= F || y >= F ? 0 : (png.rgba[((fy + y) * png.w + fx + x) * 4 + 3] ?? 0));
      for (let y = 0; y < F; y++) {
        for (let x = 0; x < F; x++) {
          if (a(x, y) < 128) continue;
          const o = ((fy + y) * png.w + fx + x) * 4;
          const l = lum(png.rgba[o] ?? 0, png.rgba[o + 1] ?? 0, png.rgba[o + 2] ?? 0);
          bSum += l;
          bN++;
          if (a(x - 1, y) < 32 || a(x + 1, y) < 32 || a(x, y - 1) < 32 || a(x, y + 1) < 32) {
            rSum += l;
            rN++;
          }
        }
      }
    }
  }
  return bN === 0 ? null : { body: bSum / bN, rim: rN === 0 ? bSum / bN : rSum / rN };
}

interface Out {
  hero: string;
  element: string;
  floorL: number;
  bodyL: number;
  rimL: number;
  bodyRatio: number;
  rimRatio: number;
  flag: boolean;
}

function main(): void {
  let values: { json?: boolean | undefined; 'all-floors'?: boolean | undefined; min?: string | undefined };
  try {
    values = parseArgs({ options: { json: { type: 'boolean' }, 'all-floors': { type: 'boolean' }, min: { type: 'string' } } }).values;
  } catch (e) {
    console.error((e as Error).message);
    process.exit(2);
  }
  const MIN = parseMin(values.min);
  const floorPng = decodePng(readFileSync(resolve(ROOT, 'public/assets/img/arenafloor.png')));
  const floors = STAGES.map((_, i) => floorStats(floorPng, i));
  const manifest = JSON.parse(readFileSync(resolve(ROOT, 'src/game/assets/sheets.generated.json'), 'utf8')) as { sheets: SheetInfo[] };

  const out: Out[] = [];
  for (const c of CHARACTERS) {
    const sheet = manifest.sheets.find((s) => s.sprite === c.sprite);
    if (!sheet?.url) continue;
    const sl = spriteLum(sheet, decodePng(readFileSync(resolve(ROOT, 'public/assets', sheet.url))));
    if (!sl) continue;
    const targets = values['all-floors'] ? [...STAGES] : STAGES.filter((s) => s === c.element);
    for (const st of targets) {
      const f = floors[STAGES.indexOf(st)];
      if (!f) continue;
      const bodyRatio = ratio(sl.body, f.mean);
      const rimRatio = ratio(sl.rim, f.mean);
      out.push({ hero: c.id, element: st, floorL: f.mean, bodyL: sl.body, rimL: sl.rim, bodyRatio, rimRatio, flag: Math.min(bodyRatio, rimRatio) < MIN });
    }
  }

  if (values.json) {
    console.log(JSON.stringify({ label: 'estimate', min: MIN, floors: Object.fromEntries(STAGES.map((s, i) => [s, floors[i]])), rows: out }, null, 2));
  } else {
    console.log(`Hero idle sprite vs floor luminance contrast (ESTIMATE, WCAG ratio of means, flag < ${String(MIN)})`);
    console.log('floor  meanL  p10L   p90L');
    STAGES.forEach((s, i) => console.log(`${s.padEnd(6)} ${(floors[i]?.mean ?? 0).toFixed(3)}  ${(floors[i]?.p10 ?? 0).toFixed(3)}  ${(floors[i]?.p90 ?? 0).toFixed(3)}`));
    console.log('\nhero         floor  floorL bodyL  rimL   body:floor rim:floor flag');
    for (const r of out) {
      console.log(`${r.hero.padEnd(12)} ${r.element.padEnd(6)} ${r.floorL.toFixed(3)}  ${r.bodyL.toFixed(3)} ${r.rimL.toFixed(3)}  ${r.bodyRatio.toFixed(2).padStart(8)}   ${r.rimRatio.toFixed(2).padStart(7)}  ${r.flag ? 'LOW' : ''}`);
    }
    console.log(`\n${String(out.filter((r) => r.flag).length)} of ${String(out.length)} pairs under ${String(MIN)}`);
  }
}

if (import.meta.main) main();
