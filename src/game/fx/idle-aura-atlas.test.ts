import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { hash01 } from './grim-fx';
import { IDLE_FRAMES } from './idle-aura';
import { CELL } from './idle-aura-paint';
import { ATLAS_KEY, ensureAtlas } from './idle-aura-atlas';

const NAMES = [...IDLE_FRAMES, 'halo'];
const W = 5 * CELL;
const H = Math.ceil(NAMES.length / 5) * CELL;

type Add = [string, number, number, number, number, number];
interface Fake {
  scene: Phaser.Scene;
  added: Add[];
  refresh: ReturnType<typeof vi.fn>;
  created: Array<[string, number, number]>;
  put: { data: Uint8ClampedArray } | null;
}

/** Fake scene with a no-op recording 2D context whose image data starts as `px`. */
function fake(opts: { exists?: boolean; noTex?: boolean; noCtx?: boolean; px?: number[] } = {}): Fake {
  const f: Fake = { scene: undefined as never, added: [], refresh: vi.fn(), created: [], put: null };
  const data = new Uint8ClampedArray(opts.px ?? new Array<number>(W * H * 4).fill(0));
  const noop = (): void => undefined;
  const g = new Proxy(
    {
      createRadialGradient: () => ({ addColorStop: noop }),
      getImageData: () => ({ data }),
      putImageData: (img: { data: Uint8ClampedArray }) => { f.put = img; },
    },
    { get: (t: Record<string, unknown>, k: string): unknown => t[k] ?? noop, set: () => true },
  );
  const tex = {
    getContext: () => (opts.noCtx ? null : g),
    add: (...a: Add) => { f.added.push(a); },
    refresh: f.refresh,
  };
  f.scene = {
    textures: {
      exists: () => opts.exists ?? false,
      createCanvas: (k: string, cw: number, ch: number) => { f.created.push([k, cw, ch]); return opts.noTex ? null : tex; },
    },
  } as unknown as Phaser.Scene;
  return f;
}

describe('ensureAtlas', () => {
  it('returns true without touching the canvas when the texture exists', () => {
    const f = fake({ exists: true });
    expect(ensureAtlas(f.scene)).toBe(true);
    expect(f.created).toEqual([]);
  });

  it('returns false when the canvas texture or its context is unavailable', () => {
    expect(ensureAtlas(fake({ noTex: true }).scene)).toBe(false);
    const f = fake({ noCtx: true });
    expect(ensureAtlas(f.scene)).toBe(false);
    expect(f.added).toEqual([]);
  });

  it('creates a 5-column canvas and registers every frame plus halo on the CELL grid', () => {
    const f = fake();
    expect(ensureAtlas(f.scene)).toBe(true);
    expect(ATLAS_KEY).toBe('idle-fx');
    expect(f.created).toEqual([[ATLAS_KEY, W, H]]);
    expect(NAMES[NAMES.length - 1]).toBe('halo');
    expect(f.added).toEqual(NAMES.map((n, i): Add => [n, 0, (i % 5) * CELL, Math.floor(i / 5) * CELL, CELL, CELL]));
    expect(f.refresh).toHaveBeenCalledTimes(1);
  });

  it('leaves fully transparent pixels untouched', () => {
    const f = fake();
    ensureAtlas(f.scene);
    expect(f.put?.data.every((v) => v === 0)).toBe(true);
  });

  it('scales alpha by 0.72+0.28n and caps rgb at 205+50n using the pixel hash', () => {
    const px = new Array<number>(W * H * 4).fill(0);
    px.splice(0, 4, 255, 255, 255, 255);
    px.splice(12, 4, 10, 20, 30, 100);
    const f = fake({ px });
    ensureAtlas(f.scene);
    const d = f.put?.data;
    expect(d?.length).toBe(W * H * 4);
    if (!d) return;
    const a0 = Math.round(255 * (0.72 + 0.28 * hash01(0, 21)));
    const l0 = Math.round(205 + 50 * hash01(0, 22));
    expect([d[0], d[1], d[2], d[3]]).toEqual([l0, l0, l0, a0]);
    const a3 = Math.round(100 * (0.72 + 0.28 * hash01(3, 21)));
    expect([d[12], d[13], d[14], d[15]]).toEqual([10, 20, 30, a3]);
    expect([d[28], d[29], d[30], d[31]]).toEqual([0, 0, 0, 0]);
  });
});
