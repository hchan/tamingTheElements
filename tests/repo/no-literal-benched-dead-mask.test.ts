import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('benched/dead mask', () => {
  it('src/game uses EntityFlag.benched | EntityFlag.dead, never the literal 16 | 32', () => {
    const files = readdirSync('src/game', { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.ts'))
      .map((f) => join('src/game', f));
    const bad = files.filter((f) => /\b16\s*\|\s*32\b/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
