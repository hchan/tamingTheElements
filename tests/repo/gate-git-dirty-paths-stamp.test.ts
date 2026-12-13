/**
 * dirtyPaths and readStamp (tools/ci/gate-git.ts) against a throwaway git repo under the worktree .scratch/.
 * Neither takes an injected runner, so a real (tiny, local) repo is the fake. Nothing touches the real repo.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { dirtyPaths, readStamp, recentCommitStamps } from '../../tools/ci/gate-git';
import { repoRoot as root } from './helpers/repo-root';


const base = join(root, '.scratch', 'gate-git-dirty-paths-stamp-test', `repo-${String(process.pid)}`);

const sh = (args: string[]): void => {
  const r = spawnSync('git', args, { timeout: 60_000, cwd: base, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
};
const put = (name: string, text: string): void => {
  mkdirSync(dirname(join(base, name)), { recursive: true });
  writeFileSync(join(base, name), text);
};

beforeEach(() => {
  rmSync(base, { recursive: true, force: true });
  mkdirSync(base, { recursive: true });
  sh(['init', '-q']);
  sh(['config', 'user.email', 't@example.invalid']);
  sh(['config', 'user.name', 't']);
  sh(['config', 'commit.gpgsign', 'false']);
  put('a.txt', 'one\n');
  put('b.txt', 'bbb bbb bbb bbb\n');
  put('keep with space.txt', 'x\n');
  sh(['add', '-A']);
  sh(['commit', '-q', '-m', 'init']);
});
afterAll(() => {
  rmSync(join(root, '.scratch', 'gate-git-dirty-paths-stamp-test', `repo-${String(process.pid)}`), { recursive: true, force: true });
});

describe('dirtyPaths', () => {
  it('is empty for a clean tree', () => {
    expect(dirtyPaths(base)).toEqual([]);
  });
  it('lists a modified tracked file', () => {
    put('a.txt', 'two\n');
    expect(dirtyPaths(base)).toEqual(['a.txt']);
  });
  it('lists an untracked file but not an ignored one', () => {
    put('.gitignore', 'ignored.txt\n');
    put('new.txt', 'n\n');
    put('ignored.txt', 'i\n');
    expect(dirtyPaths(base)).toEqual(['.gitignore', 'new.txt']);
  });
  it('lists a staged rename as delete plus add (--no-renames), sorted', () => {
    sh(['mv', 'b.txt', 'c.txt']);
    expect(dirtyPaths(base)).toEqual(['b.txt', 'c.txt']);
  });
  it('lists a deleted tracked file', () => {
    rmSync(join(base, 'a.txt'));
    expect(dirtyPaths(base)).toEqual(['a.txt']);
  });
  it('keeps a path with spaces whole, modified and untracked', () => {
    put('keep with space.txt', 'y\n');
    put('dir x/new file.txt', 'n\n');
    expect(dirtyPaths(base)).toEqual(['dir x/new file.txt', 'keep with space.txt']);
  });
  it('lists a file once when it is staged and edited again', () => {
    put('a.txt', 'two\n');
    sh(['add', 'a.txt']);
    put('a.txt', 'three\n');
    expect(dirtyPaths(base)).toEqual(['a.txt']);
  });
});

describe('readStamp', () => {
  const stampFile = (name: string): string => join(base, '.git', 'tte-gate', name);
  const plant = (name: string, text: string): void => {
    mkdirSync(join(base, '.git', 'tte-gate'), { recursive: true });
    writeFileSync(stampFile(name), text);
  };

  it('returns undefined when the stamp is missing', () => {
    expect(readStamp(base, 'commit-none.json')).toBeUndefined();
  });
  it('returns the parsed stamp when present', () => {
    plant('commit-ok.json', JSON.stringify({ schema: 1, treeKey: 'abc', totalSec: 12 }));
    expect(readStamp(base, 'commit-ok.json')).toEqual({ schema: 1, treeKey: 'abc', totalSec: 12 });
  });
  it('does not read a truncated stamp as valid', () => {
    plant('commit-trunc.json', '{"schema": 1, "treeKey": "ab');
    expect(readStamp(base, 'commit-trunc.json')).toBeUndefined();
  });
  it('does not read an empty or garbage stamp as valid', () => {
    plant('commit-empty.json', '');
    plant('commit-junk.json', 'GREEN');
    expect(readStamp(base, 'commit-empty.json')).toBeUndefined();
    expect(readStamp(base, 'commit-junk.json')).toBeUndefined();
  });
  it('does not read JSON null or a bare number or array as a stamp', () => {
    plant('commit-null.json', 'null');
    plant('commit-num.json', '42');
    plant('commit-arr.json', '[1]');
    expect(readStamp(base, 'commit-null.json')).toBeUndefined();
    expect(readStamp(base, 'commit-num.json')).toBeUndefined();
    expect(readStamp(base, 'commit-arr.json')).toBeUndefined();
  });
  it('creates the stamp dir inside the repo git dir, never outside', () => {
    readStamp(base, 'commit-x.json');
    expect(existsSync(join(base, '.git', 'tte-gate'))).toBe(true);
  });
  it('recentCommitStamps skips bad JSON, null and a non-numeric totalSec', () => {
    plant('commit-a.json', '{bad');
    plant('commit-b.json', 'null');
    plant('commit-c.json', '{"totalSec":"x"}');
    plant('commit-d.json', '{"totalSec":12}');
    expect(recentCommitStamps(base)).toEqual([{ totalSec: 12 }]);
  });
});
