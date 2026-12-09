import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const skill = readFileSync('.claude/skills/list-table-of-last-gate-commits/SKILL.md', 'utf8');
const src = readFileSync('tools/ci/pc-greens.ts', 'utf8');

describe('list-table-of-last-gate-commits skill matches pc-greens flags', () => {
  const accepted = ['--n', '--json', '--all'];
  it('pc-greens.ts accepts the documented flags', () => {
    for (const f of accepted) expect(src, f).toContain(`'${f}'`);
  });
  it('skill lists every accepted flag', () => {
    for (const f of accepted) expect(skill, f).toContain(`\`${f}`);
  });
  it('skill no longer claims there is no --all', () => {
    expect(skill).not.toMatch(/there is no/i);
  });
  it('skill explains PC-only default and the 6 h nightly rule', () => {
    expect(skill).toMatch(/only PC greens/i);
    expect(skill).toMatch(/6 h/);
  });
  it('skill prints UNKNOWN as a red when missedHours is null', () => {
    expect(skill).toContain('missedUnknown');
    expect(skill).toContain('missed daytime hours: UNKNOWN (RED: <missedUnknown>)');
    expect(skill).toMatch(/never as 0/);
  });
});
