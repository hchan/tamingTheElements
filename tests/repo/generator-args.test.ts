import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseNoArgs } from '../../tools/assets/bake-rig-args';
import { repoRoot } from '../../tools/repo-root';

const TSX = resolve(repoRoot, 'node_modules/.bin/tsx');
const GENERATORS = [
  { script: 'tools/gen/gen-design-tables.ts', target: 'docs/GAME-DESIGN.md' },
  { script: 'tools/gen/gen-luts.ts', target: 'src/core/math/lut.generated.ts' },
  { script: 'tools/assets/build-assets.ts', target: 'public/favicon.png' },
];

describe('no-argument generators reject arguments before any write', () => {
  it('parseNoArgs', () => {
    expect(parseNoArgs([])).toBe('run');
    expect(parseNoArgs(['--help'])).toBe('help');
    expect(parseNoArgs(['-h'])).toBe('help');
    for (const bad of [['--bogus'], ['x'], ['--help', 'x'], ['--chek']]) expect(parseNoArgs(bad)).toBeNull();
  });

  for (const { script, target } of GENERATORS) {
    for (const [arg, code] of [['--help', 0], ['-h', 0], ['--bogus', 2]] as const) {
      it(`${script} ${arg} exits ${String(code)} and leaves ${target} untouched`, () => {
        const path = resolve(repoRoot, target);
        const before = { bytes: readFileSync(path), mtime: statSync(path).mtimeMs };
        const r = spawnSync(TSX, [resolve(repoRoot, script), arg], { cwd: repoRoot, encoding: 'utf8', timeout: 180_000 });
        expect(r.status).toBe(code);
        expect(`${r.stdout}${r.stderr}`).toContain('usage:');
        expect(readFileSync(path).equals(before.bytes)).toBe(true);
        expect(statSync(path).mtimeMs).toBe(before.mtime);
      });
    }
  }
});
