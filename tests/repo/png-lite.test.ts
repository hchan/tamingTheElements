import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { decodePng, encodePng } from '../../tools/assets/png-lite';

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];

function chunk(type: string, body: Uint8Array): Buffer {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'latin1');
  out.set(body, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
}

interface Opts {
  depth?: number;
  color?: number;
  interlace?: number;
}

function png(w: number, h: number, raw: Uint8Array, o: Opts = {}, idat?: Uint8Array): Uint8Array {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([o.depth ?? 8, o.color ?? 6, 0, 0, o.interlace ?? 0], 8);
  return Buffer.concat([Buffer.from(SIG), chunk('IHDR', ihdr), chunk('IDAT', idat ?? deflateSync(raw)), chunk('IEND', new Uint8Array(0))]);
}

// 3x3 RGBA image with varied values.
const W = 3;
const H = 3;
const PIX = Uint8Array.from({ length: W * H * 4 }, (_, i) => (i * 37 + 11) & 255);
const STRIDE = W * 4;

function paeth(a: number, b: number, c: number): number {
  const pa = Math.abs(b - c);
  const pb = Math.abs(a - c);
  const pc = Math.abs(a + b - 2 * c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Filter every row with filter type f, from the true pixels. */
function filtered(f: number): Uint8Array {
  const out = new Uint8Array((STRIDE + 1) * H);
  for (let y = 0; y < H; y++) {
    out[y * (STRIDE + 1)] = f;
    for (let x = 0; x < STRIDE; x++) {
      const v = PIX[y * STRIDE + x] ?? 0;
      const a = x >= 4 ? (PIX[y * STRIDE + x - 4] ?? 0) : 0;
      const b = y > 0 ? (PIX[(y - 1) * STRIDE + x] ?? 0) : 0;
      const c = x >= 4 && y > 0 ? (PIX[(y - 1) * STRIDE + x - 4] ?? 0) : 0;
      const p = [0, a, b, (a + b) >> 1, paeth(a, b, c)][f] ?? 0;
      out[y * (STRIDE + 1) + 1 + x] = (v - p) & 255;
    }
  }
  return out;
}

describe('png-lite decodePng errors', () => {
  it('rejects non-PNG bytes', () => {
    expect(() => decodePng(Uint8Array.from([1, 2, 3]))).toThrow('not a PNG');
    expect(() => decodePng(new Uint8Array(20))).toThrow('not a PNG');
  });

  it('rejects 16-bit, palette and interlaced PNGs', () => {
    const raw = new Uint8Array(1 + 8);
    expect(() => decodePng(png(1, 1, raw, { depth: 16 }))).toThrow('unsupported PNG');
    expect(() => decodePng(png(1, 1, raw, { color: 3 }))).toThrow('unsupported PNG');
    expect(() => decodePng(png(1, 1, raw, { interlace: 1 }))).toThrow('unsupported PNG');
  });

  it('rejects a bad filter byte', () => {
    const raw = filtered(0);
    raw[0] = 5;
    expect(() => decodePng(png(W, H, raw))).toThrow('bad PNG filter 5');
  });

  it('rejects a wrong data length', () => {
    expect(() => decodePng(png(W, H, filtered(0).subarray(0, 10)))).toThrow('bad PNG data length');
  });

  it('throws on a cut-off IDAT', () => {
    const z = deflateSync(filtered(0));
    expect(() => decodePng(png(W, H, filtered(0), {}, z.subarray(0, z.length - 6)))).toThrow();
  });
});

describe('png-lite decodePng pixels', () => {
  it('decodes RGB with alpha 255', () => {
    const rgb = new Uint8Array(1 + 6);
    rgb.set([10, 20, 30, 40, 50, 60], 1);
    const img = decodePng(png(2, 1, rgb, { color: 2 }));
    expect(Array.from(img.data)).toEqual([10, 20, 30, 255, 40, 50, 60, 255]);
  });

  it('decodes filter 0 to the source pixels', () => {
    expect(Array.from(decodePng(png(W, H, filtered(0))).data)).toEqual(Array.from(PIX));
  });

  for (const [f, name] of [[1, 'Sub'], [2, 'Up'], [3, 'Average'], [4, 'Paeth']] as const) {
    it(`filter ${String(f)} (${name}) matches filter 0`, () => {
      expect(Array.from(decodePng(png(W, H, filtered(f))).data)).toEqual(Array.from(PIX));
    });
  }
});

describe('png-lite encodePng', () => {
  it('round-trips and is deterministic', () => {
    const img = { width: W, height: H, data: PIX };
    const a = encodePng(img);
    expect(Buffer.from(a).equals(Buffer.from(encodePng(img)))).toBe(true);
    const back = decodePng(a);
    expect(back.width).toBe(W);
    expect(back.height).toBe(H);
    expect(Array.from(back.data)).toEqual(Array.from(PIX));
  });
});
