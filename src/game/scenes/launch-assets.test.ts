import { describe, expect, it } from 'vitest';
import { PAINT_TEXTURE, PAINT_URL, STAGE_TEXTURE, STAGE_URL, TILE_TEXTURE, TILE_URL } from './launch';

/** The Arcade stage art keys Preload loads without the lazy terrain chunk: distinct keys, and the files must exist. */
describe('launch stage art constants', () => {
  const pairs = [
    [STAGE_TEXTURE, STAGE_URL],
    [PAINT_TEXTURE, PAINT_URL],
    [TILE_TEXTURE, TILE_URL],
  ] as const;

  it('uses distinct texture keys and urls', () => {
    expect(new Set(pairs.map((p) => p[0])).size).toBe(3);
    expect(new Set(pairs.map((p) => p[1])).size).toBe(3);
  });

  it.each(pairs)('%s points at a relative png', (_key, url) => {
    expect(url.startsWith('/')).toBe(false);
    expect(url.endsWith('.png')).toBe(true);
  });
});
