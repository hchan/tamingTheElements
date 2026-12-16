import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { lum, lumRgb, ratio } from './helpers/contrast';
import { scratchDir, scratchRoot } from './helpers/scratch-root';
import { walkFiles } from './helpers/walk-files';

/** Cases added after mutation probing (mutation-probe-repo-helpers-1216) showed the sibling tests too weak. */
describe('contrast helper pinned values', () => {
  it('uses the 2.4 gamma exponent on mid grey (sRGB 128 = 0.2158605)', () => {
    expect(lumRgb([128, 128, 128])).toBeCloseTo(0.21586, 5);
    expect(ratio('#808080', '#000000')).toBeCloseTo(5.317, 3);
  });
  it('uses the 12.92 linear divisor for dark channels', () => {
    expect(lumRgb([5, 5, 5])).toBeCloseTo(5 / 255 / 12.92, 10);
    expect(lum('#050505')).toBeCloseTo(0.001518, 6);
  });
});

describe('walkFiles recursion and filtering', () => {
  const tree = (): string => {
    const base = scratchDir('walk-probe-');
    mkdirSync(join(base, 'sub/deep'), { recursive: true });
    for (const f of ['a.ts', 'b.txt', 'a.ts.bak', 'sub/c.ts', 'sub/deep/d.ts', 'sub/deep/e.md']) writeFileSync(join(base, f), 'x');
    return base;
  };
  it('matches only names ending with the extension, not names containing it', () => {
    const base = tree();
    expect(walkFiles(base, '.ts').map((p) => p.slice(base.length + 1)).sort()).toEqual(['a.ts', 'sub/c.ts', 'sub/deep/d.ts']);
  });
});

describe('scratchRoot creation', () => {
  it('creates a missing .scratch under the cwd', () => {
    const cwd = mkdtempSync(join(resolve('.scratch'), 'cwd-probe-'));
    const spy = vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    try {
      expect(existsSync(join(cwd, '.scratch'))).toBe(false);
      expect(scratchRoot()).toBe(join(cwd, '.scratch'));
      expect(existsSync(join(cwd, '.scratch'))).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
});
