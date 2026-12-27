import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

describe('one owner for the drawn hero scale (hero-display-scale-ignored-1227)', () => {
  it('no view sizes a hero body from the sim box alone: arcadeHeroScale is read only through arcadeBodyScale', () => {
    const root = fileURLToPath(new URL('../../src/game', import.meta.url));
    const callers = (readdirSync(root, { recursive: true }) as string[])
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
      .filter((f) => /\barcadeHeroScale\(/.test(readFileSync(join(root, f), 'utf8')))
      .map((f) => f.replaceAll('\\', '/'))
      .sort();
    expect(callers).toEqual(['views/display-scale.ts', 'views/hero-scale.ts']);
  });
});
