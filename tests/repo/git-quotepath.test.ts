import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { dirtyPaths } from '../../tools/ci/gate-git';

const base = join(__dirname, '..', '..', '.scratch', 'git-quotepath');
let dir = '';
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('dirtyPaths with non-ASCII filenames', () => {
  it('returns raw names for tracked-modified and untracked files', () => {
    mkdirSync(base, { recursive: true });
    dir = mkdtempSync(join(base, 'r-'));
    const g = (...a: string[]): string => execFileSync('git', a, { cwd: dir, encoding: 'utf8', timeout: 60_000 });
    g('init', '-q');
    g('config', 'user.email', 't@t');
    g('config', 'user.name', 't');
    writeFileSync(join(dir, 'é.ts'), 'a');
    g('add', '-A');
    g('commit', '-q', '-m', 'x');
    writeFileSync(join(dir, 'é.ts'), 'b');
    writeFileSync(join(dir, 'ü new.ts'), 'c');
    expect(dirtyPaths(dir)).toEqual(['é.ts', 'ü new.ts']);
  });
});
