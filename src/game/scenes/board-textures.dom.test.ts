import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { emberColor, emberTexture } from './board-ember';
import { faceTexture } from './board-face';

/** 2D context stand-in: every pixel read back is an opaque mid grey. */
function fakeContext() {
  const stops: string[] = [];
  const written: Uint8ClampedArray[] = [];
  const ctx = {
    drawImage: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), closePath: vi.fn(), save: vi.fn(), restore: vi.fn(), clip: vi.fn(), fillRect: vi.fn(), stroke: vi.fn(),
    createRadialGradient: () => ({ addColorStop: (_at: number, color: string) => { stops.push(color); } }),
    getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4).fill(65) }),
    putImageData: (image: { data: Uint8ClampedArray }) => { written.push(image.data); },
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  return { ctx, stops, written };
}

function fakeTextures(installed: readonly string[]) {
  const keys = new Set(installed);
  const addCanvas = vi.fn((key: string) => { keys.add(key); });
  const textures = { exists: (k: string) => keys.has(k), get: () => ({ getSourceImage: () => ({ width: 10, height: 10 }) }), addCanvas };
  return { textures: textures as unknown as Phaser.Textures.TextureManager, addCanvas };
}

const sum = (rgb: string): number => (rgb.match(/\d+/g) ?? []).reduce((n, v) => n + Number(v), 0);

afterEach(() => { vi.restoreAllMocks(); });

describe('ember floor of the fire ring', () => {
  it('maps dark rock to red and cracks to bright orange', () => {
    const [r, g, b] = emberColor(35);
    expect(r).toBeGreaterThan(100);
    expect(r).toBeGreaterThan(3 * g);
    expect(g).toBeGreaterThan(b);
    expect(emberColor(95)[0]).toBe(255);
    expect(emberColor(95)[1]).toBeGreaterThan(140);
    expect(emberColor(0)).toEqual([45, 8, 4]);
    expect(emberColor(255)).toEqual([255, 222, 120]);
  });

  it('composes eight squares round the centre once, from the installed fire floor', () => {
    const { ctx, written } = fakeContext();
    const { textures, addCanvas } = fakeTextures(['bg:fire']);
    expect(emberTexture(textures)).toBe('board:ember');
    expect(emberTexture(textures)).toBe('board:ember');
    expect(addCanvas).toHaveBeenCalledTimes(1);
    const places = ctx.drawImage.mock.calls.map((c) => `${String(c[5])},${String(c[6])}`);
    expect(new Set(places).size).toBe(8);
    expect(places).not.toContain('128,128');
    expect([...(written[0] ?? []).slice(0, 3)]).toEqual(emberColor(65));
  });

  it('is absent without the installed art or a 2D canvas, so the plain floor stays', () => {
    fakeContext();
    expect(emberTexture(fakeTextures([]).textures)).toBeUndefined();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(emberTexture(fakeTextures(['bg:fire']).textures)).toBeUndefined();
  });
});

describe('token face', () => {
  it('draws player two larger on a paler backing than player one', () => {
    const { ctx, stops } = fakeContext();
    const { textures } = fakeTextures([]);
    faceTexture(textures, 'map:x', 0, 0x7a5a32, 100);
    faceTexture(textures, 'map:x', 1, 0x7a5a32, 100);
    const widths = ctx.drawImage.mock.calls.filter((c) => c.length === 9).map((c) => c[7] as number);
    expect(widths).toHaveLength(2);
    expect((widths[1] ?? 0) / (widths[0] ?? 1)).toBeCloseTo(1.15, 1);
    const [inner0 = '', outer0 = '', inner1 = '', outer1 = ''] = stops;
    expect(sum(inner1)).toBeGreaterThan(sum(inner0));
    expect(sum(outer1)).toBeGreaterThan(sum(outer0) * 2);
  });
});
