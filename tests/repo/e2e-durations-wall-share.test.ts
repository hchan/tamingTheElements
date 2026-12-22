import { describe, expect, it } from 'vitest';
import { summarize, type PwResults } from '../../tools/ci/e2e-durations';

const meta = { source: 's', sha: 'x', recordedAt: 'r' };
const t0 = Date.parse('2026-12-21T14:00:00.000Z');
const at = (sec: number): string => new Date(t0 + sec * 1000).toISOString();
const test = (startSec: number, durSec: number) => ({ results: [{ duration: durSec * 1000, startTime: at(startSec) }] });

describe('e2e:durations under parallel workers', () => {
  it('a spec that shared the run with three others is costed by its wall share, not its inflated duration', () => {
    // Four workers each run one 40 s test over the same 40 s: the run took 40 s, so the four specs cost 10 s each (sum = wall time).
    const spec = (file: string) => ({ title: 't', file, tests: [test(0, 40)] });
    const res: PwResults = { suites: [{ specs: ['a.spec.ts', 'b.spec.ts', 'c.spec.ts', 'd.spec.ts'].map(spec) }] };
    const d = summarize(res, meta);
    expect(Object.values(d.specs).map((v) => v.sec)).toEqual([10, 10, 10, 10]);
  });

  it('a solo (one worker) run keeps each test at its own duration', () => {
    const res: PwResults = { suites: [{ specs: [{ title: 't', file: 'a.spec.ts', tests: [test(0, 3), test(3, 2)] }] }] };
    expect(summarize(res, meta).specs['a.spec.ts']?.sec).toBe(5);
  });

  it('results without startTime fall back to the raw duration', () => {
    const res: PwResults = { suites: [{ specs: [{ title: 't', file: 'a.spec.ts', tests: [{ results: [{ duration: 7000 }] }] }] }] };
    expect(summarize(res, meta).specs['a.spec.ts']?.sec).toBe(7);
  });
});
