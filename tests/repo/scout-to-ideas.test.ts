import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Brief, ideaText, parseBriefs, planIdeas } from '../../tools/ci/scout-to-ideas';

const FIXTURE = `# scout output

## new-thing
files: a.ts, b.ts
goal: do it
test: tests/repo/x.test.ts
acceptance: green
sim: no
size: M
blocked-by: other-thing

## old-thing
files: c.ts
goal: g
test: t
acceptance: a
`;

describe('scout-to-ideas', () => {
  it('parses briefs and flags missing fields', () => {
    const { briefs, problems } = parseBriefs(FIXTURE);
    expect(briefs.map((b) => b.slug)).toEqual(['new-thing', 'old-thing']);
    expect(problems).toEqual([]);
    expect(parseBriefs('## x\nfiles: a\n').problems).toEqual(['x: missing goal:', 'x: missing test:', 'x: missing acceptance:']);
  });
  it('emits idea front matter in the repo format', () => {
    const t = ideaText(parseBriefs(FIXTURE).briefs[0] as Brief, '2026-12-01');
    expect(t).toMatch(/^---\nstatus: idea\npriority: low\nadded: 2026-12-01\nsim: no\nsize: M\nblocked-by: other-thing\n---\n/);
    expect(t).toContain('# new-thing');
  });
  it('writes priority: low by default and the brief priority when given', () => {
    const [a, b] = parseBriefs(FIXTURE.replace('size: M', 'size: M\npriority: medium')).briefs as [Brief, Brief];
    const count = (t: string) => [...t.matchAll(/^priority:/gm)].length;
    expect(ideaText(a, '2026-12-01')).toContain('\npriority: medium\n');
    expect(ideaText(b, '2026-12-01')).toContain('\npriority: low\n');
    expect(count(ideaText(a, 'x')) + count(ideaText(b, 'x'))).toBe(2);
  });
  it('reports a bad priority and ignores field lines under non-brief headings', () => {
    expect(parseBriefs('## x\nfiles: a\ngoal: g\ntest: t\nacceptance: a\npriority: urgent\n').problems).toEqual(['x: priority must be high, medium or low']);
    const { briefs } = parseBriefs('## x\nfiles: a\n\n## Notes (not a brief)\ngoal: stray\n');
    expect(briefs[0]?.fields.goal).toBeUndefined();
  });
  it('skips slugs that exist in any ideas folder', () => {
    mkdirSync('.scratch', { recursive: true });
    const dir = mkdtempSync(join('.scratch', 'ideas-'));
    try {
      mkdirSync(join(dir, 'done'));
      writeFileSync(join(dir, 'done', 'old-thing.md'), '---\nstatus: done\n---\n');
      const { create, skips } = planIdeas(parseBriefs(FIXTURE).briefs, dir);
      expect(create.map((b) => b.slug)).toEqual(['new-thing']);
      expect(skips).toEqual([`skip old-thing: exists in ${join(dir, 'done', 'old-thing.md')}`]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
