import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Shipped features must not keep a TODO or FIXME marker in src/game or src/ui. Track follow-ups as files in ideas/.
import { repoRoot as root } from './helpers/repo-root';
const files = execFileSync('git', ['ls-files', 'src/game', 'src/ui'], { cwd: root, encoding: 'utf8', timeout: 30_000 })
  .split('\n')
  .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));

describe('no TODO or FIXME markers in src/game and src/ui', () => {
  it('finds none', () => {
    expect(files.length, 'scan listed no files').toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const f of files) {
      readFileSync(resolve(root, f), 'utf8')
        .split('\n')
        .forEach((line, n) => {
          if (/\b(TODO|FIXME)\b/.test(line)) offenders.push(`${f}:${String(n + 1)}: ${line.trim()}`);
        });
    }
    expect(
      offenders,
      'TODO/FIXME left in src/game or src/ui. Fix: do the work now, or delete the marker and file the follow-up as ideas/brainstorm/<slug>.md (see ideas/README.md).',
    ).toEqual([]);
  });
});
