import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { overlapGates } from '../../tools/ci/gate-overlap';
import { buildGateSummary, failingFiles, firstErrorLine } from '../../tools/ci/gate-pure';

describe('gate summary', () => {
  it('parses failing vitest files, deduped', () => {
    const tail = ' FAIL  tests/repo/a.test.ts > x > y\n FAIL  tests/core/b.test.ts\n FAIL  tests/repo/a.test.ts > z\nnoise';
    expect(failingFiles(tail)).toEqual(['tests/repo/a.test.ts', 'tests/core/b.test.ts']);
  });
  it('records node, platform and arch', () => {
    const s = buildGateSummary({ results: [], totalSec: 0, head: '', finishedAt: '', node: 'v22.1.0', platform: 'linux', arch: 'x64' });
    expect([s.node, s.platform, s.arch]).toEqual(['v22.1.0', 'linux', 'x64']);
    const d = buildGateSummary({ results: [], totalSec: 0, head: '', finishedAt: '' });
    expect([d.node, d.platform, d.arch]).toEqual([process.version, process.env['TTE_PLATFORM'] ?? process.platform, process.arch]);
  });
  it('builds per-step ok/fail with seconds and failing files', () => {
    const s = buildGateSummary({
      results: [{ name: 'lint', sec: 1.5, code: 0 }, { name: 'test', sec: 20, code: 1 }],
      tails: { test: ' FAIL  tests/repo/a.test.ts > t', lint: ' FAIL  tests/ignored.test.ts' },
      totalSec: 21, head: 'abc', finishedAt: '2026-01-01T00:00:00.000Z',
    });
    expect(s.pass).toBe(false);
    expect(s.steps).toEqual([
      { name: 'lint', ok: true, exit: 0, sec: 1.5, failingFiles: [], firstError: '' },
      { name: 'test', ok: false, exit: 1, sec: 20, failingFiles: ['tests/repo/a.test.ts'], firstError: 'FAIL  tests/repo/a.test.ts > t' },
    ]);
    expect(buildGateSummary({ results: [{ name: 'lint', sec: 1, code: 0 }], totalSec: 1, head: '', finishedAt: '' }).pass).toBe(true);
  });
});

describe('size:check failure surfacing', () => {
  it('firstError names the failing size:check line (the FAILED header is not "FAIL")', () => {
    const tail = 'assets/x.js  12 B gzip\n\nsize:check FAILED:\n  - assets/p.js contains the __TTE__ test hook; dist/ must be a production build';
    expect(firstErrorLine(tail)).toContain('size:check FAILED: - assets/p.js contains the __TTE__ test hook');
    const s = buildGateSummary({ results: [{ name: 'size:check', sec: 0.4, code: 1 }], tails: { 'size:check': tail }, totalSec: 1, head: 'h', finishedAt: '' });
    expect(s.steps[0]?.firstError).toContain('size:check FAILED');
  });
});

describe('in-progress summary', () => {
  it('complete:false is never a pass and records the running stages, free RAM and disk', () => {
    const s = buildGateSummary({ results: [{ name: 'typecheck', sec: 2, code: 0 }], totalSec: 2, head: 'h', finishedAt: '', complete: false, running: ['lint', 'test'], freeRamMb: 900, freeDiskGb: 30 });
    expect([s.pass, s.complete, s.running, s.freeRamMb, s.freeDiskGb]).toEqual([false, false, ['lint', 'test'], 900, 30]);
  });
});

describe('load evidence', () => {
  const base = { results: [], totalSec: 0, head: '', finishedAt: '' };
  it('keeps load1 and overlapGates when given', () => {
    const s = buildGateSummary({ ...base, load1: 3.25, overlapGates: 2 });
    expect([s.load1, s.overlapGates]).toEqual([3.25, 2]);
  });
  it('is -1 when missing or NaN', () => {
    const s = buildGateSummary(base);
    expect([s.load1, s.overlapGates]).toEqual([-1, -1]);
    const n = buildGateSummary({ ...base, load1: Number.NaN, overlapGates: Number.NaN });
    expect([n.load1, n.overlapGates]).toEqual([-1, -1]);
  });
  it('overlapGates counts other live slot holders and returns -1 when unreadable', () => {
    const root = mkdtempSync(join(process.cwd(), '.scratch', 'overlap-'));
    try {
      const mk = (name: string, pid: number): void => {
        mkdirSync(join(root, `${name}.lock`));
        writeFileSync(join(root, `${name}.lock`, 'owner.json'), JSON.stringify({ pid, startedAt: Date.now(), cmd: 'x' }));
      };
      mk('cpu-slot-1', process.pid);
      mk('cpu-slot-2', process.pid);
      mk('cpu-slot-3', 2 ** 22 + 12345);
      const env = { TTE_CPU_LOCK_ROOT: root };
      expect(overlapGates(process.cwd(), env)).toBe(2);
      expect(overlapGates(process.cwd(), { ...env, TTE_CPU_SLOT_NAME: 'cpu-slot-1' })).toBe(1);
      expect(overlapGates(process.cwd(), { TTE_CPU_LOCK_ROOT: join(root, 'missing') })).toBe(-1);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
