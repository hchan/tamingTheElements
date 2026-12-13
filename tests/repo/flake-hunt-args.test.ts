import { describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs, runAndRecord } from '../../tools/ci/flake-hunt';

describe('flake-hunt parseArgs', () => {
  it('rejects unknown arguments', () => {
    expect(() => parseArgs(['--budget', '30'])).toThrow(/Unknown argument: --budget/);
    expect(() => parseArgs(['stray'])).toThrow(/Unknown argument: stray/);
  });
  it('accepts --flag=value', () => {
    expect(parseArgs(['--repeat=3'])).toEqual({ budget: 60, repeat: 3, dry: false });
  });
  it('parses the documented flags', () => {
    expect(parseArgs(['--dry-run', '--budget-min', '10'])).toEqual({ budget: 10, repeat: 5, dry: true });
  });
  it('rejects bad values', () => {
    expect(() => parseArgs(['--repeat', '0'])).toThrow(/positive/);
    expect(() => parseArgs(['--budget-min'])).toThrow(/positive/);
  });
  it('rejects non-decimal spellings', () => {
    expect(() => parseArgs(['--budget-min', 'Infinity'])).toThrow(/positive/);
    expect(() => parseArgs(['--budget-min', '0x10'])).toThrow(/positive/);
    expect(() => parseArgs(['--repeat', '1e1'])).toThrow(/positive/);
  });
});

describe('flake-hunt runAndRecord torn ledger', () => {
  it('leaves a torn ledger untouched, names its path, and keeps the run status', () => {
    const dir = mkdtempSync(join('.scratch', 'torn-hunt-'));
    const ledgerPath = join(dir, 'ledger.json');
    writeFileSync(ledgerPath, '{"a.spec.ts: t": {"runs":');
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      const deps = { summaryPath: join(dir, 'none.json'), ledgerPath, now: () => 'n', clock: () => 0 };
      expect(runAndRecord(['a.spec.ts'], 2, { ...deps, run: () => ({ status: 3 }) })).toBe(3);
      expect(runAndRecord(['a.spec.ts'], 2, { ...deps, run: () => ({ status: 0 }) })).toBe(2);
      expect(err.mock.calls.map((c) => String(c[0])).join('')).toContain(ledgerPath);
      expect(readFileSync(ledgerPath, 'utf8')).toBe('{"a.spec.ts: t": {"runs":');
    } finally {
      err.mockRestore();
      out.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
