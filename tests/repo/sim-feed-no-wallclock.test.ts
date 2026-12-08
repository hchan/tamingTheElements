import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

// Modules that feed or replay the sim input stream. ESLint's wall-clock ban covers src/core only, so guard these here.
// performance.now is deliberately allowed (injected clocks).
const DIRS = ['src/game/net', 'src/game/loop', 'src/game/replay', 'src/game/input', 'src/game/platform/input'];
const BANNED = /\bMath\.random\s*\(|\bDate\.now\s*\(|\bnew Date\s*\(/;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? walk(join(dir, e.name))
      : e.name.endsWith('.ts') && !/\.test\.ts$/.test(e.name) ? [join(dir, e.name)] : []);
}

describe('sim-feeding modules avoid wall-clock and unseeded randomness', () => {
  for (const dir of DIRS) {
    it(`${dir} has no Math.random(, Date.now( or new Date(`, () => {
      const files = walk(join(repoRoot, dir));
      expect(files.length, `${dir} has no non-test .ts files; update DIRS`).toBeGreaterThan(0);
      const bad = files
        .filter((f) => BANNED.test(readFileSync(f, 'utf8')))
        .map((f) => f.slice(repoRoot.length + 1));
      expect(bad, 'use the tick or an injected clock / seeded stream').toEqual([]);
    });
  }
});
