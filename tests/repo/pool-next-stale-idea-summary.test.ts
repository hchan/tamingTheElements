import { describe, expect, it } from 'vitest';
import { staleIdeasOf } from '../../tools/ci/coord-tick';
import { orderNextLines, staleIdeasLine } from '../../tools/ci/pool-check-next';

const base = { candidates: 'candidate a [small]', blocked: [], summary: ['parallel cap: 1'], rest: ['x: merged but idea not moved to done (m)'] };

describe('pool-next-stale-idea-summary', () => {
  it('prints the stale-ideas summary as the first --next line, keeping the per-slug lines', () => {
    const lines = orderNextLines({ ...base, stale: staleIdeasLine(['x']) });
    expect(lines[0]).toBe('stale-ideas 1: x (merged, run idea:move <slug> done)');
    expect(lines[1]).toBe('candidate a [small]');
    expect(lines).toContain('x: merged but idea not moved to done (m)');
  });
  it('prints no summary with none stale', () => {
    expect(staleIdeasLine([])).toBeUndefined();
    expect(orderNextLines({ ...base, stale: staleIdeasLine([]) })[0]).toBe('candidate a [small]');
  });
  it('lists several slugs and coord-tick finds the line', () => {
    const l = staleIdeasLine(['a', 'b']) as string;
    expect(l).toBe('stale-ideas 2: a, b (merged, run idea:move <slug> done)');
    expect(staleIdeasOf(`${l}\ncandidate z [small]`)).toBe(l);
    expect(staleIdeasOf('candidate z [small]')).toBeUndefined();
  });
});
