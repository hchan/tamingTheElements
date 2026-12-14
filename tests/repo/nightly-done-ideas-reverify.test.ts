import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readDoneIdeas, reverifyLines } from '../../tools/ci/nightly-done-ideas';
import { findDoneIdea } from '../../tools/ci/nightly-status';

const dirs: string[] = [];
const scratch = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'ndi-'));
  dirs.push(d);
  return d;
};
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

const SHA = 'a'.repeat(40);

describe('readDoneIdeas', () => {
  it('lists done ideas by the run sha range, not by the clock', () => {
    const repo = scratch();
    mkdirSync(join(repo, 'ideas', 'done'), { recursive: true });
    writeFileSync(join(repo, 'ideas', 'done', 'fix-x.md'), 'a.spec.ts:5');
    const calls: string[][] = [];
    const run = (_c: string, args: string[]): { code: number; stdout: string } => {
      calls.push(args);
      return { code: 0, stdout: '\x01abc1234 2026-11-29T01:00:00Z\nideas/done/fix-x.md\n' };
    };
    const ideas = readDoneIdeas(run, repo, {}, { sha: SHA, finishedAt: '2026-11-30T00:00:00Z' });
    expect(calls[0]?.[1]).toBe(`${SHA}..main`);
    expect(calls[0]?.some((a) => a.startsWith('--since'))).toBe(false);
    expect(ideas.map((i) => i.slug)).toEqual(['fix-x']);
  });

  it('a done idea in the sha range counts as a fix even when its commit date is before the run finished', () => {
    const ref = { file: 'a.spec.ts', title: 't', line: 5 };
    const idea = { slug: 'fix-x', text: 'a.spec.ts:5', sha: 'abc1234', mergedAt: '2026-11-29T01:00:00Z' };
    expect(findDoneIdea(ref, [idea], '2026-11-30T00:00:00Z')).toBeUndefined();
    expect(findDoneIdea(ref, [idea], '2026-11-30T00:00:00Z', true)).toEqual({ slug: 'fix-x', sha: 'abc1234' });
  });
});

describe('reverifyLines', () => {
  it('shows the recorded reverify status', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'reverify-status.json'), JSON.stringify({ schema: 1, at: '2026-12-14T03:00:00Z', outcome: 'ok', reason: 'exit 0', S: 's'.repeat(40), B: 'b'.repeat(40), specs: ['tests/e2e/arcade-local.spec.ts'] }));
    const [l] = reverifyLines(dir);
    expect(l).toContain('reverify: ok at 2026-12-14T03:00:00Z');
    expect(l).toContain('arcade-local.spec.ts');
  });
  it('says so when missing or broken', () => {
    const dir = scratch();
    expect(reverifyLines(dir)).toEqual(['reverify: no status recorded']);
    writeFileSync(join(dir, 'reverify-status.json'), '{bad');
    expect(reverifyLines(dir)[0]).toContain('unreadable');
  });
});
