import { describe, expect, it } from 'vitest';
import { listOwed, loadOwed, markDone, parseOwed, removeOwed } from '../../tools/ci/owed-reruns';

describe('owed-reruns ledger', () => {
  it('the committed ledger parses, has no duplicate spec and may be empty', () => {
    const e = loadOwed(process.cwd());
    expect(new Set(e.map((x) => x.spec)).size).toBe(e.length);
  });
  it('rejects malformed rows', () => {
    expect(() => parseOwed({ entries: [{ spec: 'a' }] })).toThrow();
    expect(() => parseOwed({})).toThrow();
  });
  it('lists only owed entries and mark-done clears one', () => {
    const row = { reason: 'r', addedBy: 'a', added: '2026-11-30' };
    const e = parseOwed({
      entries: [
        { ...row, spec: 'a.spec.ts', status: 'owed' },
        { ...row, spec: 'b.spec.ts', status: 'owed' },
      ],
    });
    const spec = 'a.spec.ts';
    const after = markDone(e, spec);
    expect(listOwed(after).length).toBe(listOwed(e).length - 1);
    expect(listOwed(after).some((x) => x.spec === spec)).toBe(false);
    expect(() => markDone(e, 'nope')).toThrow();
  });
  it('removeOwed drops one entry and throws on an unknown spec', () => {
    const row = { reason: 'r', addedBy: 'a', added: '2026-11-30', status: 'owed' };
    const e = parseOwed({ entries: [{ ...row, spec: 'a' }, { ...row, spec: 'b' }] });
    expect(removeOwed(e, 'a').map((x) => x.spec)).toEqual(['b']);
    expect(() => removeOwed(e, 'zzz')).toThrow();
  });
});
