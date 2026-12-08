import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.ts') ? [join(dir, e.name)] : [],
  );
}

describe('benched/dead mask', () => {
  it('src/game uses EntityFlag.benched | EntityFlag.dead, never the literal 16 | 32', () => {
    const bad = walk('src/game').filter((f) => /\b16\s*\|\s*32\b/.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  });
});
