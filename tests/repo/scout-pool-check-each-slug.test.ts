import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { classedCandidates } from '../../tools/ci/pool-check';
import { classLines, classifySlugs, scoutBriefProblems } from '../../tools/ci/scout-brief-check';

describe('scout brief check', () => {
  it('flags slugs without a pool:check result', () => {
    expect(scoutBriefProblems('- foo-bar: do a thing')).toEqual(['foo-bar: no pool:check result']);
  });
  it('accepts clean results and requires blocked exits to be marked', () => {
    expect(scoutBriefProblems('- a-b pool:check exit 0')).toEqual([]);
    expect(scoutBriefProblems('- a-b pool:check exit 11')).toEqual(['a-b: exit 11 but not marked dropped/blocked']);
    expect(scoutBriefProblems('- a-b pool:check exit 10 dropped')).toEqual([]);
    expect(scoutBriefProblems('- a-b pool:check exit 13')).toEqual(['a-b: exit 13 but not marked dropped/blocked']);
    expect(scoutBriefProblems('- a-b pool:check exit 13 dropped')).toEqual([]);
  });
});

describe('scout prefilter via pool verdict', () => {
  const verdicts: Record<string, { code: number; reason?: string }> = {
    done: { code: 10, reason: 'ideas/done file exists' },
    noidea: { code: 13, reason: 'no idea file' },
    mention: { code: 10, reason: 'merge on main (shipped): abc Merge foo (mention)' },
    fresh: { code: 0 },
  };
  const cs = classifySlugs(['done', 'noidea', 'mention', 'fresh'], (s) => verdicts[s] as { code: number });
  it('drops done and no-idea slugs, keeps launchable, verifies merge-only exit 10', () => {
    expect(cs.map((c) => [c.slug, c.kind])).toEqual([['done', 'drop'], ['noidea', 'drop'], ['mention', 'verify'], ['fresh', 'keep']]);
    expect(classLines(cs)).toEqual(['DROP done: ideas/done file exists', 'DROP noidea: no idea file', 'VERIFY mention: merge on main (shipped): abc Merge foo (mention)']);
  });
});

describe('scout dedupe against done and merged', () => {
  const known = { doneSlugs: new Set(['old-idea']), mergeSubjects: ['Merge Merge fix thing (fix-thing)', 'Merge other (other-wp-long)'] };
  const fresh = () => ({ code: 0 });
  const kinds = (slugs: string[]) => classifySlugs(slugs, fresh, known).map((c) => [c.slug, c.kind, c.reason]);
  it('drops a slug in ideas/done', () => {
    expect(kinds(['old-idea'])).toEqual([['old-idea', 'drop', 'already in ideas/done']]);
  });
  it('drops a slug in a merge subject but not a prefix of a longer slug', () => {
    expect(kinds(['fix-thing', 'other-wp', 'new-one'])).toEqual([
      ['fix-thing', 'drop', 'already merged: Merge Merge fix thing (fix-thing)'],
      ['other-wp', 'keep', undefined],
      ['new-one', 'keep', undefined],
    ]);
  });
  it('is inert without injected inputs', () => {
    expect(classifySlugs(['old-idea'], fresh)[0]?.kind).toBe('keep');
  });
});

describe('scout:check wiring', () => {
  it('has a package script and is named in the coordinator loop', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
    expect(pkg.scripts['scout:check']).toBe('tsx tools/ci/scout-brief-check.ts');
    expect(readFileSync('.claude/rules/coordinator-loop.md', 'utf8')).toContain('pnpm scout:check');
  });
});

describe('planner prompt', () => {
  it('tells planners to run pool:check on each slug and drop exit 10', () => {
    const t = readFileSync('.claude/agents/small-planner.md', 'utf8');
    expect(t).toContain('run `pnpm pool:check <slug>` on every proposed slug');
    expect(t).toContain('drop any that exits 10');
  });
});

describe('classedCandidates tolerance', () => {
  it('does not throw when an idea file vanishes between listing and reading', () => {
    const top = mkdtempSync(join(tmpdir(), 'pool-enoent-'));
    try {
      const d = join(top, 'ideas/brainstorm');
      mkdirSync(d, { recursive: true });
      writeFileSync(join(d, 'ok.md'), '---\nstatus: idea\nadded: 2026-11-29\n---\n# ok\n');
      // dangling symlink: listed by readdir, ENOENT on read
      symlinkSync(join(top, 'gone.md'), join(d, 'ghost.md'));
      expect(() => classedCandidates(top, new Map(), false)).not.toThrow();
    } finally { rmSync(top, { recursive: true, force: true }); }
  });
});
