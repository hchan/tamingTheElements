import { describe, expect, it } from 'vitest';
import { parseScoutBriefs } from '../../tools/ci/scout-format';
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
