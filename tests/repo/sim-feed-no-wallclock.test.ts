import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/repo-root';

// Modules that feed or replay the sim input stream. ESLint's wall-clock ban covers src/core only, so guard these here.
// performance.now is deliberately allowed (injected clocks).
const DIRS = ['src/game/net', 'src/game/loop', 'src/game/replay', 'src/game/input', 'src/game/platform/input'];
const BANNED = /\bMath\.random\s*\(|\bDate\.now\s*\(|\bnew Date\s*\(/;

describe('sim-feeding modules avoid wall-clock and unseeded randomness', () => {
  for (const dir of DIRS) {
    it(`${dir} has no Math.random(, Date.now( or new Date(`, () => {
      const root = join(repoRoot, dir);
      const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
        .map((f) => join(root, f));
      expect(files.length, `${dir} has no non-test .ts files; update DIRS`).toBeGreaterThan(0);
      const bad = files
        .filter((f) => BANNED.test(readFileSync(f, 'utf8')))
        .map((f) => f.slice(repoRoot.length + 1));
      expect(bad, 'use the tick or an injected clock / seeded stream').toEqual([]);
    });
  }
});
