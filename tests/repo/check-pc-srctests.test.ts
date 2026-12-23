import { describe, expect, it } from 'vitest';
import { runCheckPc, type CheckDeps } from '../../tools/ci/check-pc';
import { CHECK_PC_STALE_SRCTESTS, changedE2eSpecs, staleSrcTestsLines } from '../../tools/ci/check-pc-srctests';
import type { GateQueue } from '../../tools/ci/pc-gate';
import type { Durations } from '../../tools/ci/touched-specs';

const dur = (srcTests: number): Durations => ({
  recordedAt: '2026-12-23T00:00:00Z', sha: 'x', source: 's', smoke: { sec: 1, tests: 1 },
  specs: { 'a.spec.ts': { sec: 5, tests: 3, srcTests }, 'b.spec.ts': { sec: 5, tests: 2, srcTests: 9 } },
} as unknown as Durations);
const counts = (): number => 2;
const all = ['a.spec.ts', 'b.spec.ts', 'new.spec.ts'];

describe('check:pc stale srcTests precheck', () => {
  it('names a changed spec whose count differs and the fix command; ignores unchanged specs', () => {
    const l = staleSrcTestsLines(['tests/e2e/a.spec.ts'], dur(3), counts, all);
    expect(l).toHaveLength(1);
    expect(l[0]).toContain('a.spec.ts: recorded 3, actual 2');
    expect(l[0]).toContain('e2e:durations -- --sync-src --write --only a.spec.ts');
    expect(l[0]).not.toContain('b.spec.ts'); // b is stale too (9 vs 2) but unchanged
    expect(staleSrcTestsLines(['tests/e2e/a.spec.ts'], dur(2), counts, all)).toEqual([]);
    expect(staleSrcTestsLines(['src/x.ts'], dur(3), counts, all)).toEqual([]);
  });

  it('flags a changed spec with no row, and skips deleted specs', () => {
    expect(staleSrcTestsLines(['tests/e2e/new.spec.ts'], dur(2), counts, all)[0]).toContain('new.spec.ts: no row');
    expect(changedE2eSpecs(['tests/e2e/gone.spec.ts', 'tests/e2e/a.spec.ts'], all)).toEqual(['a.spec.ts']);
  });

  it('check:pc exits 84 before any submit and prints the fix line', async () => {
    let submitted = 0;
    const queue: GateQueue = {
      ready: () => Promise.resolve(true), submit: () => { submitted++; return Promise.resolve('raw'); },
      poll: () => Promise.resolve(0), fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
    };
    const lines: string[] = [];
    const d: CheckDeps = {
      queue, prepare: () => undefined, changed: () => ['tests/e2e/a.spec.ts'], preflight: () => ({ ok: true }),
      srcTestsCheck: (c) => staleSrcTestsLines(c, dur(3), counts, all), dir: '.scratch', newId: () => 'u1', out: (s) => { lines.push(s); },
    };
    expect(await runCheckPc(d)).toBe(CHECK_PC_STALE_SRCTESTS);
    expect(CHECK_PC_STALE_SRCTESTS).toBe(84);
    expect(submitted).toBe(0);
    expect(lines.join('')).toContain('--sync-src --write --only a.spec.ts');
  });
});
