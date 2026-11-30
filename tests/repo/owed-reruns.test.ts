import { describe, expect, it } from 'vitest';
import { listOwed, loadOwed, markDone, parseOwed } from '../../tools/ci/owed-reruns';

describe('owed-reruns ledger', () => {
  it('the committed ledger parses and is seeded', () => {
    const e = loadOwed(process.cwd());
    expect(e.length).toBeGreaterThanOrEqual(7);
    expect(e.some((x) => x.spec.includes('turn-flip-shots'))).toBe(true);
  });
  it('rejects malformed rows', () => {
    expect(() => parseOwed({ entries: [{ spec: 'a' }] })).toThrow();
    expect(() => parseOwed({})).toThrow();
  });
  it('lists only owed entries and mark-done clears one', () => {
    const e = loadOwed(process.cwd());
    const spec = e[0]?.spec ?? '';
    expect(spec).not.toBe('');
    const after = markDone(e, spec);
    expect(listOwed(after).length).toBe(listOwed(e).length - 1);
    expect(listOwed(after).some((x) => x.spec === spec)).toBe(false);
    expect(() => markDone(e, 'nope')).toThrow();
  });
});
