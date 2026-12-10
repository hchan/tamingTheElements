import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseJsonl, resetTornWarnings, warnTorn } from '../../tools/ci/jsonl-read';

describe('warnTorn', () => {
  let writes: string[];
  beforeEach(() => {
    resetTornWarnings();
    writes = [];
    vi.spyOn(process.stderr, 'write').mockImplementation((chunk: string | Uint8Array) => {
      writes.push(String(chunk));
      return true;
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    resetTornWarnings();
  });

  it('is silent for a count of 0', () => {
    expect(warnTorn('f', 0)).toBe(false);
    expect(writes).toEqual([]);
  });

  it('writes once per (file, count) and pluralises', () => {
    expect(warnTorn('f', 2)).toBe(true);
    expect(writes).toEqual(['warning: f: 2 torn JSONL lines skipped\n']);
    expect(warnTorn('f', 2)).toBe(false);
    expect(writes).toHaveLength(1);
    expect(warnTorn('f', 1)).toBe(true);
    expect(writes[1]).toBe('warning: f: 1 torn JSONL line skipped\n');
  });

  it('resetTornWarnings lets the same warning write again', () => {
    warnTorn('f', 2);
    resetTornWarnings();
    expect(warnTorn('f', 2)).toBe(true);
    expect(writes).toHaveLength(2);
  });
});

describe('parseJsonl', () => {
  it('counts a throwing accept as dropped, not torn', () => {
    const text = '{"a":1}\n\n{bad\n{"a":2}\n{"a":3}\n';
    const r = parseJsonl<number>(text, (v) => {
      const a = (v as { a: number }).a;
      if (a === 2) throw new Error('odd shape');
      if (a === 3) return undefined;
      return a;
    });
    expect(r.rows).toEqual([1]);
    expect(r.torn).toBe(1);
  });
});
