import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fallbackRows, pickSlice, rank, refusal, runAndRecord } from '../../tools/ci/flake-hunt';
import { existsSync, statSync } from 'node:fs';
import { vi } from 'vitest';
import { LEDGER_PATH, main, mergeSummary, rollUp, specOf } from '../../tools/ci/flake-ledger';

describe('flake-ledger', () => {
  it('accumulates runs and passes and stamps lastRun', () => {
    const a = mergeSummary({}, [{ key: 'a.spec.ts: t', runs: 5, passes: 4, p90Ms: 100 }], 'D1');
    const b = mergeSummary(
      a,
      [
        { key: 'a.spec.ts: t', runs: 5, passes: 5, p90Ms: 0 },
        { key: 'b.spec.ts: u', runs: 0, passes: 0, p90Ms: 9 },
      ],
      'D2',
    );
    expect(b).toEqual({ 'a.spec.ts: t': { runs: 10, passes: 9, lastRun: 'D2', p90Ms: 100 } });
    expect(a['a.spec.ts: t']?.runs).toBe(5);
  });
  it('rolls tests up per spec file', () => {
    const l = mergeSummary(
      {},
      [
        { key: 'x.spec.ts: a', runs: 2, passes: 2, p90Ms: 10 },
        { key: 'x.spec.ts: b', runs: 2, passes: 1, p90Ms: 20 },
      ],
      'D',
    );
    expect(specOf('x.spec.ts: a')).toBe('x.spec.ts');
    expect(rollUp(l)).toEqual([{ spec: 'x.spec.ts', runs: 4, passes: 3, p90Ms: 30 }]);
  });
});

describe('flake-hunt slice picker', () => {
  const l = mergeSummary(
    {},
    [
      { key: 'ok.spec.ts: t', runs: 10, passes: 10, p90Ms: 1000 },
      { key: 'bad.spec.ts: t', runs: 10, passes: 6, p90Ms: 1000 },
      { key: 'slow.spec.ts: t', runs: 10, passes: 10, p90Ms: 90000 },
    ],
    'D',
  );
  const all = ['ok.spec.ts', 'bad.spec.ts', 'slow.spec.ts', 'new.spec.ts'];
  it('ranks never-run, then lowest pass rate, then slowest', () => {
    expect(rank(all, rollUp(l))).toEqual(['new.spec.ts', 'bad.spec.ts', 'slow.spec.ts', 'ok.spec.ts']);
  });
  it('respects the budget but always picks one', () => {
    expect(pickSlice(all, l, 0.01, 1)).toEqual(['new.spec.ts']);
    expect(pickSlice(all, l, 2, 1)).toEqual(['new.spec.ts', 'bad.spec.ts', 'ok.spec.ts']);
    expect(pickSlice(all, l, 1000, 1)).toHaveLength(4);
  });
  it('refuses CI, the Mac and a missing remote', () => {
    expect(refusal({ CI: '1' }, true)).toMatch(/CI is set/);
    expect(refusal({ TTE_E2E_LOCAL: '1' }, true)).toMatch(/Mac is not allowed/);
    expect(refusal({}, false)).toMatch(/no PC remote/);
    expect(refusal({}, true)).toBeUndefined();
  });
});

describe('flake-hunt auto-record', () => {
  const scratch = (): string => {
    mkdirSync('.scratch', { recursive: true });
    return mkdtempSync(join('.scratch', 'fh-'));
  };
  type Row = { runs: number; passes: number; lastRun: string; p90Ms: number };
  it('records one ledger entry per spec when the router wrote no summary', () => {
    const dir = scratch();
    try {
      const ledgerPath = join(dir, 'ledger.json');
      let t = 0;
      const code = runAndRecord(['a.spec.ts', 'b.spec.ts'], 5, {
        run: () => ({ status: 1 }),
        summaryPath: join(dir, 'missing.json'),
        ledgerPath,
        now: () => 'NOW',
        clock: () => (t += 100_000),
      });
      expect(code).toBe(1);
      const l = JSON.parse(readFileSync(ledgerPath, 'utf8')) as Record<string, Row>;
      expect(Object.keys(l)).toEqual(['a.spec.ts', 'b.spec.ts']);
      expect(l['a.spec.ts']).toEqual({ runs: 5, passes: 0, lastRun: 'NOW', p90Ms: 10000 });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('still records when the run throws, and prefers the router summary when present', () => {
    const dir = scratch();
    try {
      const ledgerPath = join(dir, 'ledger.json');
      const base = { summaryPath: join(dir, 's.json'), ledgerPath, now: () => 'N', clock: () => 0 };
      expect(() =>
        runAndRecord(['a.spec.ts'], 2, {
          ...base,
          run: () => {
            throw new Error('interrupted');
          },
        }),
      ).toThrow('interrupted');
      expect((JSON.parse(readFileSync(ledgerPath, 'utf8')) as Record<string, Row>)['a.spec.ts']?.passes).toBe(0);
      expect(fallbackRows(['a.spec.ts'], 2, 0, 0)[0]?.passes).toBe(2);
      writeFileSync(base.summaryPath, JSON.stringify([{ key: 'c.spec.ts: t', runs: 3, passes: 3, p90Ms: 5 }]));
      runAndRecord(['a.spec.ts'], 2, { ...base, run: () => ({ status: 0 }) });
      const l = JSON.parse(readFileSync(ledgerPath, 'utf8')) as Record<string, Row>;
      expect(l['c.spec.ts: t']?.runs).toBe(3);
      expect(l['a.spec.ts']?.runs).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it('falls back to per-spec rows when the router summary is torn or not an array of rows', () => {
    for (const body of ['{', '{"a":1}', 'null', '[{"key":"x"}]']) {
      const dir = scratch();
      try {
        const ledgerPath = join(dir, 'ledger.json');
        const summaryPath = join(dir, 's.json');
        writeFileSync(summaryPath, body);
        const code = runAndRecord(['a.spec.ts'], 2, { run: () => ({ status: 1 }), summaryPath, ledgerPath, now: () => 'N', clock: () => 0 });
        expect(code).toBe(1);
        const l = JSON.parse(readFileSync(ledgerPath, 'utf8')) as Record<string, Row>;
        expect(Object.keys(l)).toEqual(['a.spec.ts']);
        expect(l['a.spec.ts']?.passes).toBe(0);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
  });
  it('rethrows the run error even when the summary is torn, and records the fallback', () => {
    const dir = scratch();
    try {
      const ledgerPath = join(dir, 'ledger.json');
      const summaryPath = join(dir, 's.json');
      writeFileSync(summaryPath, '{');
      expect(() =>
        runAndRecord(['a.spec.ts'], 2, {
          run: () => {
            throw new Error('interrupted');
          },
          summaryPath,
          ledgerPath,
          now: () => 'N',
          clock: () => 0,
        }),
      ).toThrow('interrupted');
      expect(Object.keys(JSON.parse(readFileSync(ledgerPath, 'utf8')) as object)).toEqual(['a.spec.ts']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('flake-ledger main usage', () => {
  it('--help returns 0 with usage on stdout; bad usage returns 2 without touching the ledger', () => {
    const before = existsSync(LEDGER_PATH) ? statSync(LEDGER_PATH).mtimeMs : null;
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(main(['--help'])).toBe(0);
      expect(main(['-h'])).toBe(0);
      expect(String(out.mock.calls[0]?.[0])).toContain('usage:');
      expect(main([])).toBe(2);
      expect(main(['--bogus'])).toBe(2);
      expect(String(err.mock.calls[0]?.[0])).toContain('usage:');
    } finally {
      out.mockRestore();
      err.mockRestore();
    }
    expect(existsSync(LEDGER_PATH) ? statSync(LEDGER_PATH).mtimeMs : null).toBe(before);
  });
});

describe('flake-ledger main torn input', () => {
  it('a torn summary file returns 2 and leaves the ledger bytes unchanged', () => {
    const dir = mkdtempSync(join('.scratch', 'torn-'));
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, '[{"key":');
    const before = existsSync(LEDGER_PATH) ? readFileSync(LEDGER_PATH, 'utf8') : null;
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(main(['merge', bad])).toBe(2);
      expect(String(err.mock.calls[0]?.[0])).toContain(bad);
      expect(main(['merge', join(dir, 'missing.json')])).toBe(2);
    } finally {
      err.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
    expect(existsSync(LEDGER_PATH) ? readFileSync(LEDGER_PATH, 'utf8') : null).toBe(before);
  });
});
