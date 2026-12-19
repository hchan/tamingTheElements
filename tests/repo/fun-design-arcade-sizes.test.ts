import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARCADE_E, ARCADE_T, ARCADE_W } from '../../src/core/sim/state';
import { repoRoot as ROOT } from './helpers/repo-root';

const SIZES: Record<string, number> = { ARCADE_E, ARCADE_T, ARCADE_W };
const DOCS = join(ROOT, 'docs');

function mdFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? mdFiles(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : [],
  );
}

describe('docs quote the Arcade layout sizes correctly', () => {
  it('every `ARCADE_[ETW] = N` in docs/ matches src/core/sim/state.ts', () => {
    const bad: string[] = [];
    for (const file of mdFiles(DOCS)) {
      for (const m of readFileSync(file, 'utf8').matchAll(/\b(ARCADE_[ETW])\s*=\s*(\d+)/g)) {
        const actual = SIZES[m[1] ?? ''];
        if (actual !== Number(m[2])) bad.push(`${file}: ${m[0]} (actual ${String(actual)})`);
      }
    }
    expect(bad).toEqual([]);
  });
});
