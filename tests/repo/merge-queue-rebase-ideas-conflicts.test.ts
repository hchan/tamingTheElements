import { describe, expect, it } from 'vitest';
import { resolveIdeasRebase } from '../../tools/ci/merge-queue-pure';

const idea = (extra: string): string => `---\nstatus: idea\n---\n# x\n${extra}\n`;

function deps(files: string[][], stages: Record<string, [string | undefined, string | undefined]>) {
  const written: Record<string, string> = {};
  let step = 0;
  return {
    written,
    d: {
      unmerged: () => files[step] ?? [],
      stage: (n: 2 | 3, f: string) => stages[f]?.[n - 2],
      write: (f: string, t: string) => void (written[f] = t),
      next: () => ++step >= files.length,
    },
  };
}

describe('resolveIdeasRebase (ideas-only rebase conflicts)', () => {
  it('unions an ideas-only conflict and finishes the rebase', () => {
    const f = 'ideas/brainstorm/a.md';
    const { d, written } = deps([[f]], { [f]: [idea('main line'), idea('branch line')] });
    expect(resolveIdeasRebase(d)).toBe(true);
    expect(written[f]).toContain('main line');
    expect(written[f]).toContain('branch line');
  });
  it('handles several stopped steps', () => {
    const a = 'ideas/brainstorm/a.md';
    const b = 'ideas/brainstorm/b.md';
    const { d } = deps([[a], [b]], { [a]: [idea('1'), idea('2')], [b]: [idea('3'), idea('4')] });
    expect(resolveIdeasRebase(d)).toBe(true);
  });
  it('refuses a conflict outside ideas/ (rebase aborted, rc 4 path stays)', () => {
    const { d, written } = deps([['ideas/brainstorm/a.md', 'src/core/x.ts']], {});
    expect(resolveIdeasRebase(d)).toBe(false);
    expect(written).toEqual({});
  });
  it('refuses a true delete (no moved copy found)', () => {
    const f = 'ideas/brainstorm/a.md';
    const { d } = deps([[f]], { [f]: [undefined, idea('x')] });
    expect(resolveIdeasRebase(d)).toBe(false);
  });
  it('follows main moving the idea while the branch edited it', () => {
    const f = 'ideas/brainstorm/a.md';
    const n = 'ideas/done/a.md';
    const { d, written } = deps([[f]], { [f]: [undefined, idea('branch edit')] });
    const removed: string[] = [];
    expect(resolveIdeasRebase({ ...d, moved: (side) => (side === 2 ? { path: n, text: idea('main done') } : undefined), remove: (x) => void removed.push(x) })).toBe(true);
    expect(removed).toEqual([f]);
    expect(written[n]).toContain('branch edit');
    expect(written[n]).toContain('main done');
    expect(written[f]).toBeUndefined();
  });
  it('follows the branch moving the idea while main edited it', () => {
    const f = 'ideas/brainstorm/a.md';
    const n = 'ideas/done/a.md';
    const { d, written } = deps([[f]], { [f]: [idea('main edit'), undefined] });
    expect(resolveIdeasRebase({ ...d, moved: (side) => (side === 3 ? { path: n, text: idea('branch done') } : undefined), remove: () => undefined })).toBe(true);
    expect(written[n]).toContain('main edit');
    expect(written[n]).toContain('branch done');
  });
  it('refuses a move whose target is outside ideas/', () => {
    const f = 'ideas/brainstorm/a.md';
    const { d } = deps([[f]], { [f]: [undefined, idea('x')] });
    expect(resolveIdeasRebase({ ...d, moved: () => ({ path: 'src/a.md', text: 'x' }) })).toBe(false);
  });
});
