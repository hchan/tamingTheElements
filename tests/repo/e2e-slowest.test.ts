import { describe, expect, it } from 'vitest';
import { renderSlowest } from '../../tools/ci/e2e-slowest';
import type { Durations } from '../../tools/ci/touched-specs';

const d: Durations = {
  schema: 1,
  source: 't',
  sha: 'x',
  recordedAt: '',
  smoke: { sec: 0, tests: 0 },
  specs: { 'a.spec.ts': { sec: 100, tests: 4 }, 'b.spec.ts': { sec: 300, tests: 2 }, 'c.spec.ts': { sec: 100, tests: 1 } },
};

describe('renderSlowest', () => {
  it('sorts slowest first, breaking ties by name, with share of run', () => {
    const lines = renderSlowest(d).split('\n');
    expect(lines[2]).toBe('| b.spec.ts | 300 | 2 | 150.0 | 60.0 |');
    expect(lines[3]).toBe('| a.spec.ts | 100 | 4 | 25.0 | 20.0 |');
    expect(lines[4]).toContain('c.spec.ts');
  });
  it('limits to top N and reports the total', () => {
    const out = renderSlowest(d, 1);
    expect(out).not.toContain('a.spec.ts');
    expect(out).toContain('Total 500 s over 3 specs; the top 1 are 60.0%.');
  });
});
