// Mutation probes: cases added after hand-flipping conditions in tools/assets (bake-rig-math, write-atomic, png-lite,
// hero-floor-contrast) and tools/gen/gen-luts-pure left their sibling tests green. Each case goes red under its mutation.
import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rq, trs } from '../../tools/assets/bake-rig-math';
import { decodePng as decodeHero } from '../../tools/assets/hero-floor-contrast';
import { decodePng, encodePng } from '../../tools/assets/png-lite';
import { writeAtomic, type AtomicFs } from '../../tools/assets/write-atomic';
import { renderLutModule, type LutRules } from '../../tools/gen/gen-luts-pure';

const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function chunk(type: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  out.set(body, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}
function png(w: number, h: number, color: number, raw: Uint8Array, extra: Buffer[] = []): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, color, 0, 0, 0], 8);
  return Buffer.concat([SIG, chunk('IHDR', ihdr), ...extra, chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array(0))]);
}
/** 2x2 RGBA: row 0 is filter 0 with ch0 = 10, 20; row 1 uses `filter` with raw bytes chosen so ch0 of pixel 0 decodes to 5. */
const twoByTwo = (filter: number): Buffer =>
  png(2, 2, 6, Uint8Array.from([0, 10, 0, 0, 0, 20, 0, 0, 0, filter, 251, 0, 0, 0, 0, 0, 0, 0]));

describe('bake-rig-math', () => {
  it('rounds a Q16 half up, not down', () => {
    expect(rq(98304)).toBe(2); // 1.5 -> 2 (floor would give 1)
  });
  it('a 90 degree rotation puts -sin in b and +sin in c', () => {
    const m = trs({ rot: 90, dx: 0, dy: 0, sx: 10000, sy: 10000 }, 0, 0);
    expect(m[1]).toBe(-65536);
    expect(m[3]).toBe(65536);
  });
});

describe('writeAtomic', () => {
  function recordingFs(failWrite: boolean): { fs: AtomicFs; calls: unknown[][] } {
    const calls: unknown[][] = [];
    const fs = {
      writeFileSync: (...a: unknown[]) => {
        calls.push(['write', ...a]);
        if (failWrite) throw new Error('ENOSPC');
      },
      renameSync: () => undefined,
      rmSync: (...a: unknown[]) => {
        calls.push(['rm', ...a]);
      },
    } as unknown as AtomicFs;
    return { fs, calls };
  }
  it('removes the temp file with force: true when the write fails', () => {
    const { fs, calls } = recordingFs(true);
    expect(() => {
      writeAtomic('/x/out.bin', 'a', fs);
    }).toThrow('ENOSPC');
    expect(calls.find((c) => c[0] === 'rm')).toEqual(['rm', '/x/out.bin.tmp', { force: true }]);
  });
  it('passes a mode of 0 through to writeFileSync', () => {
    const { fs, calls } = recordingFs(false);
    writeAtomic('/x/out.bin', 'a', fs, { mode: 0 });
    expect(calls[0]).toEqual(['write', '/x/out.bin.tmp', 'a', { mode: 0 }]);
  });
});

describe('png-lite', () => {
  it('paeth tie pb == pc picks b, not c', () => {
    // pixel 1 ch0: a = 5, b = 20, c = 10 -> pa 10, pb 5, pc 5
    expect(Array.from(decodePng(twoByTwo(4)).data.subarray(4 * 2, 4 * 2 + 8))).toEqual([5, 0, 0, 0, 20, 0, 0, 0]);
  });
  it('average filter floors (a + b) / 2', () => {
    // pixel 0: (0 + 10) >> 1 = 5 -> raw 251 gives 251 + 5 = 0 (mod 256); pixel 1: raw 0 + ((0 + 20) >> 1) = 10
    const d = decodePng(twoByTwo(3)).data;
    expect([d[8], d[12]]).toEqual([(251 + 5) & 255, (0 + (((d[8] ?? 0) + 20) >> 1)) & 255]);
    expect(d[12]).toBe(10);
  });
  it('rejects trailing bytes in the inflated data', () => {
    const raw = Uint8Array.from([0, 1, 2, 3, 4, 99]);
    expect(() => decodePng(png(1, 1, 6, raw))).toThrow('bad PNG data length');
  });
  it('encodes with zlib level 9 (byte-for-byte)', () => {
    const w = 64;
    const data = Uint8Array.from({ length: w * w * 4 }, (_, i) => ((i >> 2) * 7 + (i & 3) * 31 + ((i * i) >> 9)) & 255);
    const raw = new Uint8Array((w * 4 + 1) * w);
    for (let y = 0; y < w; y++) raw.set(data.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
    const idat = deflateSync(raw, { level: 9 });
    const out = Buffer.from(encodePng({ width: w, height: w, data }));
    expect(out.includes(idat)).toBe(true);
  });
});

describe('hero-floor-contrast decodePng', () => {
  it('uses alpha 255 for a palette PNG with no tRNS chunk', () => {
    const img = decodeHero(png(1, 1, 3, Uint8Array.from([0, 0]), [chunk('PLTE', Uint8Array.from([9, 8, 7]))]));
    expect(Array.from(img.rgba)).toEqual([9, 8, 7, 255]);
  });
  it('rejects 8-bit RGB (colour type 2)', () => {
    expect(() => decodeHero(png(1, 1, 2, Uint8Array.from([0, 1, 2, 3])))).toThrow(/unsupported PNG/);
  });
  it('average filter floors (a + b) / 2', () => {
    const d = decodeHero(twoByTwo(3)).rgba;
    expect(d[8]).toBe((251 + 5) & 255);
    expect(d[12]).toBe((0 + (((d[8] ?? 0) + 20) >> 1)) & 255);
  });
  it('paeth tie pb == pc picks b, not c', () => {
    expect(decodeHero(twoByTwo(4)).rgba[12]).toBe(20);
  });
});

describe('renderLutModule', () => {
  it('zero-pads the bit pattern to 16 hex digits', () => {
    const damageMultiplier: LutRules['levelScaling']['damageMultiplier'] = {};
    for (let l = 0; l <= 20; l++) damageMultiplier[String(l)] = { v: 0, bits: '0000000000000000' };
    expect(renderLutModule({ levelScaling: { damageMultiplier } })).toContain('  0,\n');
  });
});
