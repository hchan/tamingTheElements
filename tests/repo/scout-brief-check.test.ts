import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { classifySlugs, commitMention, knownReason, scoutBriefProblems, type KnownWork } from '../../tools/ci/scout-brief-check';

const known = (o: Partial<KnownWork> = {}): KnownWork => ({ doneSlugs: new Set(), mergeSubjects: [], ...o });

describe('knownReason', () => {
  it('reports a slug in doneSlugs', () => {
    expect(knownReason('foo', known({ doneSlugs: new Set(['foo']) }))).toMatch(/ideas\/done/);
  });
  it('matches a merge subject naming the slug', () => {
    expect(knownReason('foo-bar', known({ mergeSubjects: ['Merge foo-bar (foo-bar)'] }))).toContain('already merged');
  });
  it('does not match a hyphen-delimited name inside a longer slug', () => {
    expect(knownReason('foo', known({ mergeSubjects: ['Merge foo-bar (foo-bar)'] }))).toBeUndefined();
    expect(knownReason('bar', known({ mergeSubjects: ['Merge foo-bar (foo-bar)'] }))).toBeUndefined();
  });
  it('returns undefined when nothing matches', () => {
    expect(knownReason('zzz', known())).toBeUndefined();
  });
});

describe('commitMention', () => {
  it('finds a non-merge subject naming the slug', () => {
    expect(commitMention('x-y', known({ commitSubjects: ['Close x ideas (x-y)'] }))).toContain('named in commit');
  });
  it('ignores longer slugs and missing commitSubjects', () => {
    expect(commitMention('x', known({ commitSubjects: ['Close (x-y)'] }))).toBeUndefined();
    expect(commitMention('x', known())).toBeUndefined();
  });
});

describe('classifySlugs', () => {
  it('classifies drop, verify and keep', () => {
    const k = known({ doneSlugs: new Set(['d']), commitSubjects: ['Close thing (m)'] });
    const verdict = (s: string) => (s === 'v' ? { code: 10, reason: 'merge mention' } : s === 'n' ? { code: 13 } : { code: 0 });
    const r = classifySlugs(['d', 'v', 'm', 'n', 'k'], verdict, k);
    expect(r.map((c) => c.kind)).toEqual(['drop', 'verify', 'verify', 'drop', 'keep']);
  });
  it('keeps an exit-13 slug listed in newSlugs', () => {
    const r = classifySlugs(['s'], () => ({ code: 13 }), known(), new Set(['s']));
    expect(r).toEqual([{ slug: 's', kind: 'keep' }]);
  });
  it('drops exit 10 only when the reason is ideas/done', () => {
    expect(classifySlugs(['a'], () => ({ code: 10, reason: 'ideas/done/a.md' }))[0]?.kind).toBe('drop');
  });
});

describe('scoutBriefProblems', () => {
  const brief = (pool: string) => `## my-slug\nfiles: a.ts\ngoal: g\ntest: t\nacceptance: a\npool:check exit ${pool}\n`;
  it('flags exit 10 without dropped', () => {
    expect(scoutBriefProblems(brief('10')).join('\n')).toContain('not marked dropped/blocked');
  });
  it('accepts exit 10 marked dropped', () => {
    expect(scoutBriefProblems(brief('10 dropped'))).toEqual([]);
  });
  it('accepts exit 13 (new slug', () => {
    expect(scoutBriefProblems(brief('13 (new slug, no idea yet)'))).toEqual([]);
  });
});

describe('scout-brief-check CLI argument errors', () => {
  const run = (arg: string) =>
    spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/scout-brief-check.ts', arg], { encoding: 'utf8', timeout: 180_000 });
  it.each(['/nonexistent', '--bogus'])('exits 2 without a stack trace for %s', (arg) => {
    const r = run(arg);
    expect(r.status).toBe(2);
    expect(r.stderr).not.toMatch(/^\s+at /m);
  });
  it('names the unreadable path', () => {
    expect(run('/nonexistent').stderr).toContain('cannot read /nonexistent');
  });
});
