import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EXIT_NO_COMMITS, gitZeroAheadFacts, mqAdd, parseMqArgs, writeStatusFile, type MqAddArgs } from '../../tools/ci/mq-add';
import { statusFileName } from '../../tools/ci/mq-status-pure';

const scratch = resolve(import.meta.dirname, '../../.scratch');
const gitIn = (dir: string, ...a: string[]): void => {
  spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { timeout: 60_000, cwd: dir });
};
const commitFile = (dir: string, name: string): void => {
  writeFileSync(join(dir, name), name);
  gitIn(dir, 'add', '.');
  gitIn(dir, 'commit', '-q', '-m', name);
};
const mkRepo = (): string => {
  mkdirSync(scratch, { recursive: true });
  const dir = mkdtempSync(join(scratch, 'mq-add-'));
  gitIn(dir, 'init', '-q', '-b', 'main');
  commitFile(dir, 'f');
  return dir;
};

describe('mq-add status helpers', () => {
  it('statusFileName is injective for a/b vs a_b and friends', () => {
    const names = ['a/b', 'a_b', 'a-b', 'a.b', 'a b', 'a_002fb', 'worktree-x/y'].map(statusFileName);
    expect(new Set(names).size).toBe(names.length);
    expect(statusFileName('worktree-x')).toBe('worktree-x.status');
  });

  it('real git: fast-forwarded tip is merged, --no-ff merged parent is merged, unmerged tip is not', () => {
    const dir = mkRepo();
    gitIn(dir, 'checkout', '-q', '-b', 'side');
    commitFile(dir, 'g');
    gitIn(dir, 'checkout', '-q', 'main');
    gitIn(dir, 'merge', '-q', '--ff-only', 'side');
    gitIn(dir, 'checkout', '-q', '-b', 'tip');
    commitFile(dir, 'extra');
    gitIn(dir, 'checkout', '-q', 'main');
    gitIn(dir, 'merge', '-q', '--ff-only', 'tip');
    gitIn(dir, 'checkout', '-q', '-b', 'noff');
    commitFile(dir, 'h');
    gitIn(dir, 'checkout', '-q', 'main');
    commitFile(dir, 'm1');
    gitIn(dir, 'merge', '-q', '--no-ff', '-m', 'm', 'noff');
    commitFile(dir, 'm2');
    expect(gitZeroAheadFacts('side', dir).mergedIntoMain).toBe(true); // ff, strict ancestor
    expect(gitZeroAheadFacts('noff', dir).mergedIntoMain).toBe(true); // merge parent
    const f = gitZeroAheadFacts('noff', dir);
    expect(f.branchSha).toMatch(/^[0-9a-f]{40}$/);
    expect(f.mainSha).toMatch(/^[0-9a-f]{40}$/);
    gitIn(dir, 'checkout', '-q', '-b', 'open');
    commitFile(dir, 'i');
    gitIn(dir, 'checkout', '-q', 'main');
    expect(gitZeroAheadFacts('open', dir).mergedIntoMain).toBe(false);
    expect(gitZeroAheadFacts('nope', dir).mergedIntoMain).toBe(false);
  });

  it('real git: a never-committed branch behind main reads not merged (empty)', () => {
    const dir = mkRepo();
    gitIn(dir, 'branch', 'stale');
    commitFile(dir, 'later');
    expect(gitZeroAheadFacts('stale', dir).mergedIntoMain).toBe(false);
  });

  it('real writeStatusFile writes under the dir and throws when it cannot', () => {
    mkdirSync(scratch, { recursive: true });
    const dir = mkdtempSync(join(scratch, 'mq-status-'));
    writeStatusFile('a/b', 'x\n', join(dir, 'sub'));
    expect(readdirSync(join(dir, 'sub'))).toEqual([statusFileName('a/b')]);
    expect(readFileSync(join(dir, 'sub', statusFileName('a/b')), 'utf8')).toBe('x\n');
    writeFileSync(join(dir, 'file'), '');
    expect(() => { writeStatusFile('a', 'x', join(dir, 'file', 'sub')); }).toThrow();
  });

  it('a status write failure returns rc 69 instead of crashing', () => {
    const out: string[] = [];
    const a = parseMqArgs(['b', 's']) as MqAddArgs;
    const rc = mqAdd(a, {
      lint: () => 0, pnpm: () => 0, diff: () => [], ahead: () => 0, log: (l) => { out.push(l); },
      zeroAheadFacts: () => ({ branchSha: 'a', mainSha: 'b', mergedIntoMain: false }),
      writeStatus: () => { throw new Error('disk full'); },
    });
    expect(rc).toBe(EXIT_NO_COMMITS);
    expect(out.some((l) => l.includes('disk full'))).toBe(true);
  });
});
