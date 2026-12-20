import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../../src/core/data/characters';
import { repoRoot as ROOT } from './helpers/repo-root';

/**
 * Hero select (`.heroFace`, background-size 400% 100%) shows frame 1 of each hero's small map sheet, so every sheet must be exactly
 * 4 square frames (width = 4 x height) or the face is squashed. The Large painted portraits are not square (vortigal 400x238,
 * umbrel 319x360), so the Tour card (`.tsFace.tsPainted`) must keep `background-size: contain`. Idea: hero-silhouette-proportions.
 */

/** Width and height from the PNG IHDR chunk (bytes 16..24 of the file). */
export function pngSize(buf: Buffer): { w: number; h: number } {
  if (buf.toString('latin1', 1, 4) !== 'PNG' || buf.toString('latin1', 12, 16) !== 'IHDR') throw new Error('not a PNG');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

/** Sheets whose size is not 4 square frames, as "name WxH". */
export function badSheets(sizes: ReadonlyMap<string, { w: number; h: number }>): string[] {
  return [...sizes].filter(([, s]) => s.h === 0 || s.w !== 4 * s.h).map(([n, s]) => `${n} ${String(s.w)}x${String(s.h)}`);
}

const read = (p: string): string => readFileSync(resolve(ROOT, p), 'utf8');

describe('hero face sheet aspect', () => {
  it('every hero small sheet is 4 square frames, as .heroFace background-size 400% 100% assumes', () => {
    expect(read('src/ui/styles/main/07-hero-grid.css')).toMatch(/\.heroFace\s*\{[^}]*background-size:\s*400% 100%/);
    const sizes = new Map<string, { w: number; h: number }>();
    for (const c of CHARACTERS) {
      const file = resolve(ROOT, 'public/assets/img/map', `${c.sprite}.png`);
      expect(existsSync(file), `${c.sprite}.png`).toBe(true);
      sizes.set(c.sprite, pngSize(readFileSync(file)));
    }
    expect(sizes.size).toBeGreaterThan(20);
    expect(badSheets(sizes)).toEqual([]);
  });

  it('the guard helper rejects a doctored 400x80 sheet', () => {
    expect(badSheets(new Map([['ok', { w: 320, h: 80 }]]))).toEqual([]);
    expect(badSheets(new Map([['bad', { w: 400, h: 80 }]]))).toEqual(['bad 400x80']);
  });

  it('.tsFace.tsPainted keeps background-size: contain for the non-square portraits', () => {
    const css = read('public/assets/css/tour-select.css');
    const rule = /\.tsFace\.tsPainted\s*\{([^}]*)\}/.exec(css);
    expect(rule, 'rule for .tsFace.tsPainted').not.toBeNull();
    // First layer is the portrait; the second (cover) is the element stage tile behind it.
    expect(rule?.[1]).toMatch(/background-size:\s*contain\s*[,;]/);
  });
});
