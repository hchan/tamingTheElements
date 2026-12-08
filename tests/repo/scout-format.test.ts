import { describe, expect, it } from 'vitest';
import { FIELD_KEYS, parseScoutBriefs } from '../../tools/ci/scout-format';
import { scoutBriefProblems, scoutSlugs } from '../../tools/ci/scout-brief-check';
import { parseBriefs } from '../../tools/ci/scout-to-ideas';

const FIXTURE = `# scout

## alpha-one
- files: a.ts, b.ts
- goal: do it
- test: t
- acceptance: ok
- pool:check exit 0

## beta-two
files: c.ts
goal: g
test: t
acceptance: a
pool:check exit 10 dropped
`;

describe('scout format shared by both entry points', () => {
  it('reads the same slugs in scout-to-ideas and scout:check, ignoring "- files:" bullets', () => {
    expect(parseBriefs(FIXTURE).briefs.map((b) => b.slug)).toEqual(['alpha-one', 'beta-two']);
    expect(scoutSlugs(FIXTURE)).toEqual(['alpha-one', 'beta-two']);
    expect(parseBriefs(FIXTURE).problems).toEqual([]);
    expect(scoutBriefProblems(FIXTURE)).toEqual([]);
  });
  it('flags a heading brief with no pool:check result or an unmarked blocked exit', () => {
    expect(scoutBriefProblems('## x-y\nfiles: a\n')).toEqual(['x-y: no pool:check result']);
    expect(scoutBriefProblems('## x-y\nfiles: a\npool:check exit 11\n')).toEqual(['x-y: exit 11 but not marked dropped/blocked']);
  });
  it('still accepts the bullet form and never reads a field bullet as a slug', () => {
    const t = '- a-b pool:check exit 0\n- files: x.ts\n- goal: y';
    expect(parseScoutBriefs(t).map((b) => [b.slug, b.form])).toEqual([['a-b', 'bullet']]);
    expect(scoutBriefProblems(t)).toEqual([]);
  });
});

describe('scout brief priority field', () => {
  const brief = (pri: string): string => `## pri-one\nfiles: a.ts\ngoal: g\ntest: t\nacceptance: a\n${pri}pool:check exit 0\n`;
  it('is a named field key', () => {
    expect(FIELD_KEYS).toContain('priority');
  });
  it('scout:check flags an invalid value', () => {
    expect(scoutBriefProblems(brief('priority: urgent\n'))).toEqual(['pri-one: priority must be high, medium or low']);
  });
  it('accepts high, medium, low and a missing priority', () => {
    for (const v of ['high', 'medium', 'low']) expect(scoutBriefProblems(brief(`priority: ${v}\n`))).toEqual([]);
    expect(scoutBriefProblems(brief(''))).toEqual([]);
  });
});
