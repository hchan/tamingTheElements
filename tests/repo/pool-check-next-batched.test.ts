import { describe, expect, it } from 'vitest';
import { withLogGrepCache } from '../../tools/ci/pool-git-cache';
import { QueuedDoneUnknown, queuedDoneChecker, queuedDoneIndex } from '../../tools/ci/pool-done';
import type { Git } from '../../tools/ci/pool-done';

/** A tree object as `git cat-file --batch` prints it (latin1): `<mode> <name>\0<20 raw bytes>` per entry. */
const treeBody = (names: string[]): string => names.map((n) => `100644 ${n}\0${'ÿ'.repeat(20)}`).join('');
const batchEntry = (id: string, names: string[]): string => {
  const body = treeBody(names);
  return `${id} tree ${String(body.length)}\n${body}\n`;
};
const T_MAIN = 'a'.repeat(40);
const T_ONE = 'b'.repeat(40);

/** Fake git for `--next`: `branches` maps branch -> its ideas/done tree id; `vanished` branches answer `missing`. */
function fakeGit(branches: Record<string, string>, trees: Record<string, string[]>, calls: string[][]): Git {
  return (args, input) => {
    calls.push(args);
    if (args[0] === 'branch') return `${Object.keys(branches).join('\n')}\n`;
    if (args[0] === 'rev-parse') return `${T_MAIN}\n`;
    if (args[0] === 'cat-file' && args[1] === '--batch-check') {
      return `${(input ?? '').split('\n').filter(Boolean).map((spec) => {
        const t = branches[spec.split(':')[0] as string];
        return t ? `${t} tree 100` : `${spec} missing`;
      }).join('\n')}\n`;
    }
    if (args[0] === 'cat-file' && args[1] === '--batch') {
      return (input ?? '').split('\n').filter(Boolean).map((id) => batchEntry(id, trees[id] ?? [])).join('');
    }
    throw new Error(`unexpected git ${args.join(' ')}`);
  };
}

describe('pool:check --next batching (pool-check-next-slow)', () => {
  it('queuedDoneIndex: subprocess count is bounded by branches, not ideas x branches, and many slugs reuse one index', () => {
    const branches: Record<string, string> = {};
    for (let i = 0; i < 300; i += 1) branches[`wt-${String(i)}`] = i === 7 ? T_ONE : T_MAIN; // 300 branches, one with a done file of its own
    const calls: string[][] = [];
    const check = queuedDoneChecker('own', fakeGit(branches, { [T_ONE]: ['s1.md', 'other.md'] }, calls));
    for (let i = 0; i < 200; i += 1) check(`idea-${String(i)}`); // 200 ideas
    expect(check('s1')).toMatch(/wt-7/);
    expect(check('nope')).toBeUndefined();
    expect(calls.length).toBeLessThanOrEqual(6); // branch list, rev-parse, one batch-check, one batch: independent of 200 x 300
  });

  it('queuedDoneIndex: a vanished branch is skipped and the others still answer', () => {
    const idx = queuedDoneIndex('own', fakeGit({ gone: '', good: T_ONE }, { [T_ONE]: ['s.md'] }, []));
    expect(idx.get('s')).toBe('good');
    expect(idx.size).toBe(1);
  });

  it('queuedDoneIndex: a git failure throws QueuedDoneUnknown, never a silent empty map; the checker warns once', () => {
    const boom: Git = () => { throw new Error('git broke'); };
    expect(() => queuedDoneIndex('own', boom)).toThrow(QueuedDoneUnknown);
    const warns: string[] = [];
    const check = queuedDoneChecker('own', boom, (m) => warns.push(m));
    expect(check('s')).toBeUndefined();
    expect(check('t')).toBeUndefined();
    expect(warns).toHaveLength(1);
    expect(warns[0]).toMatch(/UNKNOWN.*"s"/);
  });

  it('queuedDoneChecker failClosed: a git failure reads as done (launch refuses); the default display form stays fail-open', () => {
    const boom: Git = () => { throw new Error('git broke'); };
    const warns: string[] = [];
    const closed = queuedDoneChecker('own', boom, (m) => warns.push(m), true);
    expect(closed('s')).toMatch(/UNKNOWN/);
    expect(closed('t')).toMatch(/UNKNOWN/);
    expect(warns).toHaveLength(1);
    expect(queuedDoneChecker('own', boom, () => undefined)('s')).toBeUndefined();
  });

  it('queuedDoneIndex: the own branch is ignored', () => {
    const idx = queuedDoneIndex('mine', fakeGit({ mine: T_ONE }, { [T_ONE]: ['s.md'] }, []));
    expect(idx.size).toBe(0);
  });

  it('withLogGrepCache: many `log --oneline --grep=<slug> main` calls cost one `git log main`, results keep order and the -N limit', () => {
    const calls: string[][] = [];
    const git: Git = (args) => { calls.push(args); return 'c3 Merge x (a-b)\nc2 other (a-b-c)\nc1 Merge y (a-b)\n'; };
    const cached = withLogGrepCache(git);
    for (let i = 0; i < 100; i += 1) cached(['log', '--oneline', `--grep=idea-${String(i)}`, 'main']);
    expect(calls.length).toBe(1);
    expect(cached(['log', '--oneline', '-1', '--grep=a-b', 'main'])).toBe('c3 Merge x (a-b)\n');
    expect(cached(['log', '--oneline', '--grep=a-b', 'main']).split('\n').filter(Boolean)).toHaveLength(3);
    expect(cached(['log', '--oneline', '--grep=zzz', 'main']).trim()).toBe('');
    cached(['rev-parse', 'HEAD']);
    expect(calls.length).toBe(2); // other commands pass through
  });

  it('withLogGrepCache: path-limited `log -1 --since` calls cost one `git log --name-only`', () => {
    const calls: string[][] = [];
    const git: Git = (args) => { calls.push(args); return 'src/a.ts\n\nsrc/dir/b.ts\n'; };
    const cached = withLogGrepCache(git);
    const q = (f: string): string => cached(['log', '-1', '--format=%H', '--since=2026-11-12T00:00:00', 'main', '--', f]).trim();
    expect(q('src/a.ts')).not.toBe('');
    expect(q('src/dir')).not.toBe('');
    expect(q('src/missing.ts')).toBe('');
    expect(q('src/a')).toBe('');
    expect(calls.length).toBe(1);
  });
});
