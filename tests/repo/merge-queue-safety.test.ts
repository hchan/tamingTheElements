import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mergeGuarded, resetIfOurs } from '../../tools/ci/merge-queue';
import { CONFLICT_MARKER_GREP, canRevert, dirtyMainMessage, EXIT_NEW_RED, hasConflictMarkers, isIdeasOnly, mergeIdeaSides, redVerdict, resetRefusal, tail } from '../../tools/ci/merge-queue-pure';
import { EXIT_DIRTY_MAIN, EXIT_HEAD_MOVED, EXIT_THREW } from '../../tools/ci/mq-rc';

describe('merge:queue new-red guard', () => {
  it('reverts when the failing step passes on the parent', () => {
    expect(redVerdict(['pnpm typecheck'], { 'pnpm typecheck': true })).toEqual({ action: 'revert', newRed: ['pnpm typecheck'], preexisting: [] });
    expect(EXIT_NEW_RED).toBe(7);
  });
  it('keeps the merge when the step also fails on the parent', () => {
    const v = redVerdict(['pnpm typecheck'], { 'pnpm typecheck': false });
    expect(v.action).toBe('keep');
    expect(v.preexisting).toEqual(['pnpm typecheck']);
  });
  it('reverts only while HEAD is still our merge on top of the recorded parent', () => {
    expect(canRevert({ pre: 'a', head: 'm', merge: 'm', firstParent: 'a' })).toBe(true);
    expect(canRevert({ pre: 'a', head: 'n', merge: 'm', firstParent: 'a' })).toBe(false);
    expect(canRevert({ pre: 'a', head: 'm', merge: 'm', firstParent: 'b' })).toBe(false);
    expect(canRevert({ pre: 'a', head: 'a', merge: 'a', firstParent: 'a' })).toBe(false);
  });
  it('tails output', () => {
    expect(tail('1\n2\n3\n4', 2)).toBe('3\n4');
  });
});

describe('merge:queue ideas-only conflicts', () => {
  it('is ideas-only only when every path is under ideas/', () => {
    expect(isIdeasOnly(['ideas/done/a.md', 'ideas/in-progress/b.md'])).toBe(true);
    expect(isIdeasOnly(['ideas/done/a.md', 'src/x.ts'])).toBe(false);
    expect(isIdeasOnly([])).toBe(false);
  });
  it('unions bodies and keeps one front matter whose status matches the folder', () => {
    const ours = '---\nstatus: in-progress\nadded: 2026-11-01\n---\n# T\n\nours line\n';
    const theirs = '---\nstatus: done\nadded: 2026-11-01\n---\n# T\n\ntheirs line\nours line\n';
    const r = mergeIdeaSides('ideas/done/x.md', ours, theirs);
    expect(r).toBe('---\nstatus: done\nadded: 2026-11-01\n---\n# T\n\nours line\ntheirs line\n');
    expect(r.match(/^---$/gm)).toHaveLength(2);
    expect(mergeIdeaSides('ideas/in-progress/x.md', ours, theirs)).toContain('status: in-progress');
  });
});

describe('merge:queue refuses to land conflict markers', () => {
  it('detects <<<<<<<, >>>>>>> and the diff3 ||||||| separator', () => {
    expect(hasConflictMarkers('a\n<<<<<<< HEAD\nx\n')).toBe(true);
    expect(hasConflictMarkers('a\n||||||| abc123\nx\n')).toBe(true);
    expect(hasConflictMarkers('a\n>>>>>>> br\n')).toBe(true);
    expect(hasConflictMarkers('a\n=======\nplain || text\n')).toBe(false);
  });
  it('detects git rename-conflict markers (8 characters, path suffix) but not a setext underline', () => {
    expect(hasConflictMarkers('---\n<<<<<<<< HEAD:ideas/done/x.md\nstatus: done\n========\nstatus: in-progress\n>>>>>>>> wt:ideas/x.md\n---\n')).toBe(true);
    expect(hasConflictMarkers('a\n>>>>>>>>\n')).toBe(true);
    expect(hasConflictMarkers('Title\n========\nbody\n')).toBe(false);
    expect(hasConflictMarkers('a\n<<<<<< short\n')).toBe(false);
  });
  it('the git grep pattern matches the 8-character rename form', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'mq-marker8-'));
    writeFileSync(join(dir, 'f.md'), 'x\n<<<<<<<< HEAD:f.md\ny\n');
    execFileSync('git', ['init', '-q'], { cwd: dir, timeout: 60_000 });
    execFileSync('git', ['add', '.'], { cwd: dir, timeout: 60_000 });
    expect(execFileSync('git', ['grep', '-nE', CONFLICT_MARKER_GREP], { cwd: dir, encoding: 'utf8', timeout: 60_000 })).toContain('<<<<<<<<');
  });
  it('the git grep pattern matches the diff3 separator', () => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'mq-marker-'));
    writeFileSync(join(dir, 'f.md'), 'x\n||||||| abc\ny\n');
    execFileSync('git', ['init', '-q'], { cwd: dir, timeout: 60_000 });
    execFileSync('git', ['add', '.'], { cwd: dir, timeout: 60_000 });
    expect(execFileSync('git', ['grep', '-nE', CONFLICT_MARKER_GREP], { cwd: dir, encoding: 'utf8', timeout: 60_000 })).toContain('|||||||');
  });
  it('a union of sides that carry diff3 text is flagged so the queue aborts instead of landing', () => {
    const ours = '---\nstatus: idea\n---\n# T\n\n<<<<<<< HEAD\na\n||||||| deadbeef\nb\n=======\nc\n>>>>>>> br\n';
    expect(hasConflictMarkers(mergeIdeaSides('ideas/brainstorm/x.md', ours, '---\nstatus: idea\n---\n# T\n'))).toBe(true);
  });
  it('afterMerge resets to the pre-merge sha on rc=5 (source pin)', () => {
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    const i = src.indexOf('conflict markers found');
    expect(src.slice(i, i + 400)).toContain('resetIfOurs(pre, mergeSha)');
    expect(src.slice(i, i + 600)).toMatch(/return EXIT_MARKERS;/);
    expect(src).not.toMatch(/git\(\['reset', '--hard'/); // every reset goes through the HEAD re-read
  });
});

describe('merge:queue HEAD guard, dirty main and throw abort', () => {
  const mk = (): { dir: string; run: (a: string[]) => string } => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    const dir = mkdtempSync(join(resolve('.scratch'), 'mq-guard-'));
    const run = (a: string[]): string => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: dir, encoding: 'utf8', timeout: 60_000 }).trim();
    run(['init', '-q', '-b', 'main']);
    writeFileSync(join(dir, 'f.txt'), 'base\n');
    run(['add', '.']);
    run(['commit', '-qm', 'base']);
    return { dir, run };
  };
  const featureBranch = (run: (a: string[]) => string, dir: string): void => {
    run(['checkout', '-qb', 'feat']);
    writeFileSync(join(dir, 'g.txt'), 'feat\n');
    run(['add', '.']);
    run(['commit', '-qm', 'feat']);
    run(['checkout', '-q', 'main']);
  };

  it('resetRefusal explains a moved HEAD and allows our own merge', () => {
    expect(resetRefusal({ pre: 'a', head: 'm', merge: 'm', firstParent: 'a' })).toBeUndefined();
    expect(resetRefusal({ pre: 'a', head: 'n', merge: 'm', firstParent: 'a' })).toMatch(/not our merge/);
  });
  it('does not reset when another commit landed on top of our merge (HEAD moved), exit code is distinct', () => {
    const { dir, run } = mk();
    try {
      const pre = run(['rev-parse', 'HEAD']);
      featureBranch(run, dir);
      run(['merge', '-q', '--no-ff', 'feat', '-m', 'ours']);
      const ours = run(['rev-parse', 'HEAD']);
      writeFileSync(join(dir, 'other.txt'), 'someone else\n');
      run(['add', '.']);
      run(['commit', '-qm', 'other merge landed']);
      const moved = run(['rev-parse', 'HEAD']);
      expect(resetIfOurs(pre, ours, dir)).toBe(false);
      expect(run(['rev-parse', 'HEAD'])).toBe(moved);
      expect(readFileSync(join(dir, 'other.txt'), 'utf8')).toBe('someone else\n');
      expect(EXIT_HEAD_MOVED).toBe(14);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('resets when HEAD is still our merge', () => {
    const { dir, run } = mk();
    try {
      const pre = run(['rev-parse', 'HEAD']);
      featureBranch(run, dir);
      run(['merge', '-q', '--no-ff', 'feat', '-m', 'ours']);
      expect(resetIfOurs(pre, run(['rev-parse', 'HEAD']), dir)).toBe(true);
      expect(run(['rev-parse', 'HEAD'])).toBe(pre);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('a throw after git merge aborts the unfinished merge and returns EXIT_THREW', async () => {
    const { dir, run } = mk();
    try {
      featureBranch(run, dir);
      const args = { branch: 'feat', subject: 's', cleanup: false, keepWorktree: false, timeoutSec: 1, fix: false, allowStale: true };
      const rc = await mergeGuarded(args, (_a, starting) => {
        starting();
        run(['merge', '--no-commit', '--no-ff', 'feat']);
        expect(existsSync(join(dir, '.git', 'MERGE_HEAD'))).toBe(true);
        return Promise.reject(new Error('boom'));
      }, dir);
      expect(rc).toBe(EXIT_THREW);
      expect(existsSync(join(dir, '.git', 'MERGE_HEAD'))).toBe(false);
      expect(existsSync(join(dir, 'g.txt'))).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('a throw before our merge started does not abort a half-finished merge that is not ours', async () => {
    const { dir, run } = mk();
    try {
      featureBranch(run, dir);
      run(['merge', '--no-commit', '--no-ff', 'feat']);
      const args = { branch: 'feat', subject: 's', cleanup: false, keepWorktree: false, timeoutSec: 1, fix: false, allowStale: true };
      const rc = await mergeGuarded(args, () => Promise.reject(new Error('early')), dir);
      expect(rc).toBe(EXIT_THREW);
      expect(existsSync(join(dir, '.git', 'MERGE_HEAD'))).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('resetIfOurs keeps tracked edits made in main after our merge (no reset)', () => {
    const { dir, run } = mk();
    try {
      const pre = run(['rev-parse', 'HEAD']);
      featureBranch(run, dir);
      run(['merge', '-q', '--no-ff', 'feat', '-m', 'ours']);
      const ours = run(['rev-parse', 'HEAD']);
      writeFileSync(join(dir, 'f.txt'), 'edited during the check\n');
      expect(resetIfOurs(pre, ours, dir)).toBe(false);
      expect(run(['rev-parse', 'HEAD'])).toBe(ours);
      expect(readFileSync(join(dir, 'f.txt'), 'utf8')).toBe('edited during the check\n');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('the dirty check runs before the gate wait (source order)', () => {
    const src = readFileSync('tools/ci/merge-queue.ts', 'utf8');
    expect(src.indexOf('dirtyMainMessage(git(')).toBeLessThan(src.indexOf('while (gateOnMain'));
  });
  it('the CLI refuses a dirty tracked file on main, keeps it and merges nothing', () => {
    const { dir, run } = mk();
    try {
      featureBranch(run, dir);
      writeFileSync(join(dir, 'f.txt'), 'uncommitted work\n');
      const before = run(['rev-parse', 'HEAD']);
      expect(dirtyMainMessage('')).toBeUndefined();
      const r = spawnSync(resolve('node_modules/.bin/tsx'), [resolve('tools/ci/merge-queue.ts'), '--allow-stale', 'feat', 'x'], { cwd: dir, encoding: 'utf8', timeout: 180_000 });
      expect(r.status).toBe(EXIT_DIRTY_MAIN);
      expect(r.stderr).toMatch(/uncommitted tracked changes/);
      expect(readFileSync(join(dir, 'f.txt'), 'utf8')).toBe('uncommitted work\n');
      expect(run(['rev-parse', 'HEAD'])).toBe(before);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
