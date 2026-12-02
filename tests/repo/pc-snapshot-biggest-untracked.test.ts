import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { biggestUntracked, cleanGitEnv } from '../../tools/ci/pc-snapshot';

let root: string;

const put = (name: string, bytes: number): void => {
  mkdirSync(dirname(join(root, name)), { recursive: true });
  writeFileSync(join(root, name), 'x'.repeat(bytes));
};

beforeEach(() => {
  mkdirSync('.scratch', { recursive: true });
  root = resolve(mkdtempSync(join('.scratch', 'biggest-')));
  execFileSync('git', ['init', '-q'], { cwd: root, env: cleanGitEnv({}) });
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe('biggestUntracked', () => {
  it('returns [] for a repo with no untracked files', () => {
    expect(biggestUntracked(root)).toEqual([]);
  });

  it('orders by size, largest first, with byte counts', () => {
    put('small.bin', 10);
    put('big.bin', 300);
    put('dir/mid.bin', 100);
    expect(biggestUntracked(root)).toEqual([
      { path: 'big.bin', bytes: 300 },
      { path: 'dir/mid.bin', bytes: 100 },
      { path: 'small.bin', bytes: 10 },
    ]);
  });

  it('caps at n (default 5)', () => {
    for (let i = 1; i <= 8; i++) put(`f${String(i)}.bin`, i * 100);
    const top = biggestUntracked(root);
    expect(top).toHaveLength(5);
    expect(top.map((f) => f.bytes)).toEqual([800, 700, 600, 500, 400]);
    expect(biggestUntracked(root, 2).map((f) => f.path)).toEqual(['f8.bin', 'f7.bin']);
  });

  it('keeps tied files when they fit under the cap', () => {
    put('a.bin', 50);
    put('b.bin', 50);
    put('c.bin', 900);
    const top = biggestUntracked(root, 3);
    expect(top[0]).toEqual({ path: 'c.bin', bytes: 900 });
    expect(top.slice(1).map((f) => f.path).sort()).toEqual(['a.bin', 'b.bin']);
  });

  it('skips ignored files', () => {
    put('.gitignore', 12);
    writeFileSync(join(root, '.gitignore'), 'ignored.bin\n');
    put('ignored.bin', 5000);
    put('kept.bin', 7);
    expect(biggestUntracked(root).map((f) => f.path).sort()).toEqual(['.gitignore', 'kept.bin']);
  });
});
