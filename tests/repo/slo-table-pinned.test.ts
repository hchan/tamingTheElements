import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

interface Row { stage: string; cadence: string; next: string }
const slo = JSON.parse(readFileSync('tools/ci/slo.json', 'utf8')) as { rows: Row[] };
const doc = readFileSync('docs/OPTIMISTIC-CI.md', 'utf8');

const section = (heading: string): string => {
  const start = doc.indexOf(heading);
  expect(start).toBeGreaterThanOrEqual(0);
  const end = doc.indexOf('\n## ', start + 5);
  return doc.slice(start, end < 0 ? undefined : end);
};

describe('SLO table is pinned to tools/ci/slo.json', () => {
  it('has the #slo anchor and the ack command', () => {
    expect(doc).toContain('<a id="slo"></a>');
    expect(section('## SLO (canonical)')).toContain('pnpm slo:check --ack <stage> "<what you did>"');
  });

  it('every slo.json cadence appears verbatim in the cadence table', () => {
    const cadence = section('## Cadence (canonical)');
    for (const r of slo.rows) expect(cadence, r.cadence).toContain(`| ${r.cadence} |`);
  });

  it('the SLO table rows match slo.json stages, cadences and next commands', () => {
    const rows = section('## SLO (canonical)')
      .split('\n')
      .filter((l) => l.startsWith('| ') && !l.startsWith('| Stage'))
      .map((l) => l.split('|').map((c) => c.trim()));
    expect(rows.map((c) => c[1])).toEqual(slo.rows.map((r) => r.stage));
    expect(rows.map((c) => c[2])).toEqual(slo.rows.map((r) => r.cadence));
    expect(rows.map((c) => c[8])).toEqual(slo.rows.map((r) => `\`${r.next}\``));
  });
});
