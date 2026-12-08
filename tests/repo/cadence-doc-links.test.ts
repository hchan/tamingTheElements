import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');

describe('OPTIMISTIC-CI cadence section', () => {
  it('has the canonical cadence heading and the #cadence anchor', () => {
    expect(doc).toMatch(/^## Cadence \(canonical\)$/m);
    expect(doc).toContain('<a id="cadence"></a>');
  });

  it('lists every cadence row', () => {
    const start = doc.indexOf('## Cadence (canonical)');
    expect(start).toBeGreaterThanOrEqual(0);
    const section = doc.slice(start, doc.indexOf('\n## ', start + 5));
    for (const needle of ['gate:fast', 'gate:commit', 'Hourly', '23:00', '02:00', 'freezes']) {
      expect(section).toContain(needle);
    }
  });

  it('CLAUDE.md per-merge bullet links the canonical cadence', () => {
    const claude = readFileSync('CLAUDE.md', 'utf8');
    expect(claude).toContain('docs/OPTIMISTIC-CI.md#cadence');
  });

  it('gpu-pc rule says hourly and links the cadence', () => {
    const rule = readFileSync('.claude/rules/gpu-pc.md', 'utf8');
    expect(rule).toContain('docs/OPTIMISTIC-CI.md#cadence');
    expect(rule).not.toMatch(/every\s+30\s+minutes|~30 min/);
  });

  it('no longer says the PC gate runs every 30 minutes', () => {
    expect(doc).not.toMatch(/every\s+30\s+minutes|~30 min/);
  });

  it('TESTING.md links the cadence anchor and does not restate a 30 min gate', () => {
    const testing = readFileSync('docs/TESTING.md', 'utf8');
    expect(testing).toContain('OPTIMISTIC-CI.md#cadence');
    expect(testing).not.toMatch(/every\s+(~|about )?30\s+min/);
  });
});
