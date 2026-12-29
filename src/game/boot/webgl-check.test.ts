import { describe, expect, it, vi } from 'vitest';
import { MIN_TEXTURE_SIZE, detectWebgl, hasWebgl } from './webgl-check';

const canvasWith = (ok: readonly string[]) => ({
  getContext: (id: string): unknown => (ok.includes(id) ? {} : null),
});

describe('webgl check', () => {
  it('asks for the context Phaser draws with: WebGL 1, so WebGL 2 alone is not enough', () => {
    expect(hasWebgl(canvasWith(['webgl']))).toBe(true);
    expect(hasWebgl(canvasWith(['experimental-webgl']))).toBe(true);
    expect(hasWebgl(canvasWith(['webgl2']))).toBe(false);
  });
  it('rejects when no context is available', () => {
    expect(hasWebgl(canvasWith([]))).toBe(false);
  });
  it('rejects when getContext throws', () => {
    expect(
      hasWebgl({
        getContext: () => {
          throw new Error('blocked');
        },
      }),
    ).toBe(false);
  });
  it('releases the probe context with loseContext', () => {
    let lost = 0;
    const gl = { getExtension: (n: string) => (n === 'WEBGL_lose_context' ? { loseContext: () => { lost++; } } : null) };
    expect(hasWebgl({ getContext: () => gl })).toBe(true);
    expect(lost).toBe(1);
  });
  it('forceNoWebgl wins and skips the probe', () => {
    let created = false;
    const make = () => {
      created = true;
      return canvasWith(['webgl']);
    };
    expect(detectWebgl(true, make)).toBe(false);
    expect(created).toBe(false);
    expect(detectWebgl(false, make)).toBe(true);
  });
  it('probes once after a success: a later match start creates no context', async () => {
    vi.resetModules();
    const fresh = await import('./webgl-check');
    const make = vi.fn(() => canvasWith(['webgl']));
    expect(fresh.detectWebgl(false, make)).toBe(true);
    expect(fresh.detectWebgl(false, make)).toBe(true);
    expect(make).toHaveBeenCalledTimes(1);
    expect(fresh.detectWebgl(true, make)).toBe(false);
  });
  it('retries after a failed probe', async () => {
    vi.resetModules();
    const fresh = await import('./webgl-check');
    expect(fresh.detectWebgl(false, () => canvasWith([]))).toBe(false);
    expect(fresh.detectWebgl(false, () => canvasWith(['webgl']))).toBe(true);
  });
});

/** A WebGL 1 context that reports `size` as its largest texture and lists `extensions`. */
const contextWith = (size: number, extensions: readonly string[]) => ({
  getContext: (id: string): unknown =>
    id === 'webgl' ? { MAX_TEXTURE_SIZE: 0x0d33, getParameter: (n: number) => (n === 0x0d33 ? size : null), getSupportedExtensions: () => extensions } : null,
});
const PHASER_NEEDS = ['ANGLE_instanced_arrays', 'OES_vertex_array_object'];

describe('webgl check on weak graphics', () => {
  it('refuses graphics too small for the fighter pictures, which would draw as black boxes', () => {
    expect(hasWebgl(contextWith(2048, PHASER_NEEDS))).toBe(false);
    expect(hasWebgl(contextWith(4096, PHASER_NEEDS))).toBe(true);
  });
  it.each(PHASER_NEEDS)('refuses a context without %s, which Phaser throws without', (gone) => {
    expect(hasWebgl(contextWith(8192, PHASER_NEEDS.filter((n) => n !== gone)))).toBe(false);
  });
  it('no picture the game uploads is larger than the size it asks for', async () => {
    const fsSpecifier = 'node:fs';
    const fs = (await import(/* @vite-ignore */ fsSpecifier)) as {
      readdirSync: (p: string, o: { recursive: true }) => string[];
      readFileSync: (p: string) => Uint8Array;
    };
    const root = 'public/assets/img';
    // The menu backdrop is a CSS background, never a WebGL texture (ui/styles/main/01-base.css).
    const files = fs.readdirSync(root, { recursive: true }).filter((f) => /\.(png|webp)$/.test(f) && f !== 'menu/keyart-hires.webp');
    const sides = (f: string): number[] => {
      const b = fs.readFileSync(`${root}/${f}`);
      const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      if (f.endsWith('.png')) return [v.getUint32(16), v.getUint32(20)];
      const chunk = String.fromCharCode(...b.subarray(12, 16));
      const u24 = (at: number): number => v.getUint16(at, true) + (v.getUint8(at + 2) << 16);
      if (chunk === 'VP8X') return [1 + u24(24), 1 + u24(27)];
      if (chunk === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
      const bits = v.getUint32(21, true);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    };
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((f) => sides(f).some((side) => !(side <= MIN_TEXTURE_SIZE)))).toEqual([]);
  });
});
