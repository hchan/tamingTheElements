import { describe, expect, it } from 'vitest';
import {
  CONFLICT_MARKER_GREP,
  doneTwinMessage,
  hasConflictMarkers,
  ideaNotMovedMessage,
  isIdeasOnly,
  mergeIdeaSides,
  resolveIdeasRebase,
  type RebaseIdeasDeps,
} from '../../tools/ci/merge-queue-ideas';

describe('isIdeasOnly', () => {
  it('needs a non-empty list of ideas/ paths only', () => {
    expect(isIdeasOnly([])).toBe(false);
    expect(isIdeasOnly(['ideas/done/a.md', 'ideas/brainstorm/b.md'])).toBe(true);
    expect(isIdeasOnly(['ideas/done/a.md', 'docs/a.md'])).toBe(false);
  });
});

describe('mergeIdeaSides', () => {
  const fm = (status: string, extra = ''): string => `---\nstatus: ${status}\nadded: 2026-12-15\n${extra}---\n`;
  it('keeps our body, appends their new lines, adds their front matter keys', () => {
    const out = mergeIdeaSides('ideas/brainstorm/x.md', `${fm('idea')}# T\nours\n`, `---\nstatus: idea\npriority: high\n---\n# T\ntheirs\n`);
    expect(out).toBe('---\nstatus: idea\nadded: 2026-12-15\npriority: high\n---\n# T\nours\ntheirs\n');
  });
  it('forces status to the destination folder', () => {
    expect(mergeIdeaSides('ideas/done/x.md', `${fm('idea')}b\n`, `${fm('idea')}b\n`)).toContain('status: done');
    expect(mergeIdeaSides('ideas/in-progress/x.md', `${fm('idea')}b\n`, `${fm('idea')}b\n`)).toContain('status: in-progress');
    expect(mergeIdeaSides('ideas/brainstorm/x.md', `${fm('planned')}b\n`, `${fm('idea')}b\n`)).toContain('status: planned');
  });
  it('inserts a missing status and handles files without front matter', () => {
    expect(mergeIdeaSides('ideas/done/x.md', '---\nadded: 1\n---\nb\n', 'b\n')).toBe('---\nstatus: done\nadded: 1\n---\nb\n');
    expect(mergeIdeaSides('ideas/done/x.md', 'a\n', 'a\nc\n')).toBe('a\nc\n');
  });
  it('drops blank and duplicate lines, and link lines that differ only by target or have the same long prefix', () => {
    const ours = 'Follow-up item number one [a](x.md)\n';
    const theirs = 'Follow-up item number one [a](y.md)\n\nFollow-up item number one [b](z.md)\nnew line\nnew line\n';
    expect(mergeIdeaSides('ideas/x.md', ours, theirs)).toBe('Follow-up item number one [a](x.md)\nnew line\nnew line\n');
    expect(mergeIdeaSides('ideas/x.md', 'a\n\n\n', 'a\n')).toBe('a\n');
  });
});

describe('conflict markers', () => {
  it('detects <<<<<<<, >>>>>>> and diff3 ||||||| lines only at line start', () => {
    expect(hasConflictMarkers('a\n<<<<<<< HEAD\nb')).toBe(true);
    expect(hasConflictMarkers('a\n>>>>>>> br\n')).toBe(true);
    expect(hasConflictMarkers('a\n||||||| base\n')).toBe(true);
    expect(hasConflictMarkers('a\n=======\n')).toBe(false);
    expect(hasConflictMarkers('x <<<<<<< y')).toBe(false);
    expect(hasConflictMarkers('<<<<<<<\nx')).toBe(true);
    expect(hasConflictMarkers('<<<<<< short')).toBe(false);
  });
  it('exports the matching git grep pattern', () => {
    expect(CONFLICT_MARKER_GREP).toBe('^(<{7,}|>{7,}|\\|{7,}) ');
  });
});

describe('resolveIdeasRebase', () => {
  const mk = (over: Partial<RebaseIdeasDeps> & { rounds?: string[][] }): { deps: RebaseIdeasDeps; written: Record<string, string>; removed: string[] } => {
    const written: Record<string, string> = {};
    const removed: string[] = [];
    const rounds = over.rounds ?? [['ideas/done/a.md']];
    let r = 0;
    const deps: RebaseIdeasDeps = {
      unmerged: () => rounds[r] ?? [],
      stage: (n, f) => (n === 2 ? `main ${f}\n` : `branch ${f}\n`),
      write: (f, t) => void (written[f] = t),
      next: () => ++r >= rounds.length,
      remove: (f) => void removed.push(f),
      ...over,
    };
    return { deps, written, removed };
  };
  it('unions both sides over several steps, branch body first', () => {
    const { deps, written } = mk({ rounds: [['ideas/done/a.md'], ['ideas/done/b.md']] });
    expect(resolveIdeasRebase(deps)).toBe(true);
    expect(written['ideas/done/a.md']).toBe('branch ideas/done/a.md\nmain ideas/done/a.md\n');
    expect(Object.keys(written)).toEqual(['ideas/done/a.md', 'ideas/done/b.md']);
  });
  it('gives up on a non-ideas conflict, a both-deleted file and the step cap', () => {
    expect(resolveIdeasRebase(mk({ rounds: [['src/a.ts']] }).deps)).toBe(false);
    expect(resolveIdeasRebase(mk({ stage: () => undefined }).deps)).toBe(false);
    expect(resolveIdeasRebase(mk({ next: () => false }).deps, 3)).toBe(false);
  });
  it('gives up on a one-sided delete without a move, and on unresolved markers', () => {
    expect(resolveIdeasRebase(mk({ stage: (n) => (n === 2 ? undefined : 'x\n') }).deps)).toBe(false);
    expect(resolveIdeasRebase(mk({ stage: () => '<<<<<<< a\nx\n' }).deps)).toBe(false);
  });
  it('follows a move: removes the old path and writes the union at the new one', () => {
    const { deps, written, removed } = mk({
      stage: (n) => (n === 2 ? undefined : 'edit\n'),
      moved: (side, f) => (side === 2 && f === 'ideas/brainstorm/a.md' ? { path: 'ideas/done/a.md', text: 'moved\n' } : undefined),
      rounds: [['ideas/brainstorm/a.md']],
    });
    expect(resolveIdeasRebase(deps)).toBe(true);
    expect(removed).toEqual(['ideas/brainstorm/a.md']);
    expect(written['ideas/done/a.md']).toBe('edit\nmoved\n');
  });
  it('refuses a move that leaves ideas/', () => {
    const { deps } = mk({ stage: (n) => (n === 2 ? undefined : 'e\n'), moved: () => ({ path: 'docs/a.md', text: 't' }), rounds: [['ideas/brainstorm/a.md']] });
    expect(resolveIdeasRebase(deps)).toBe(false);
  });
});

describe('doneTwinMessage', () => {
  it('names each open-idea slug already done, once and sorted; ignores others', () => {
    const m = doneTwinMessage('br', ['ideas/in-progress/b.md', 'ideas/brainstorm/a.md', 'ideas/brainstorm/a.md', 'ideas/done/c.md', 'ideas/brainstorm/n.md'], (s) => s !== 'n');
    expect(m).toContain('br adds idea file(s)');
    expect(m).toContain(': a, b;');
    expect(doneTwinMessage('br', ['ideas/brainstorm/n.md'], () => false)).toBeUndefined();
  });
});

describe('ideaNotMovedMessage', () => {
  it('names the slug from the last (slug) of the subject when its idea is still in brainstorm', () => {
    const m = ideaNotMovedMessage('Merge thing (my-slug) ', (s) => s === 'my-slug');
    expect(m).toContain('WP my-slug');
    expect(m).toContain('ideas/brainstorm/my-slug.md');
  });
  it('returns undefined without a trailing slug or when not in brainstorm', () => {
    expect(ideaNotMovedMessage('Merge thing', () => true)).toBeUndefined();
    expect(ideaNotMovedMessage('Merge (a) more', () => true)).toBeUndefined();
    expect(ideaNotMovedMessage('Merge (a)', () => false)).toBeUndefined();
  });
});
