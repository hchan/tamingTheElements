import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildCheckCommand, firstFailure, parseBase, runCheckPc, type CheckDeps } from '../../tools/ci/check-pc';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { renderJob } from '../../tools/ci/pc-job';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'check-pc-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(o: { ready?: boolean; rc?: number; log?: string } = {}): { d: CheckDeps; lines: string[]; cmds: string[] } {
  const lines: string[] = [];
  const cmds: string[] = [];
  const queue: GateQueue = {
    ready: () => Promise.resolve(o.ready ?? true),
    submit: (id) => Promise.resolve(`raw-${id}`),
    poll: () => Promise.resolve(o.rc ?? 0),
    fetch: (_raw, dest) => {
      if (o.log !== undefined) { // stub PC result: the job's output.log
        mkdirSync(dest, { recursive: true });
        writeFileSync(join(dest, 'output.log'), o.log);
      }
      return Promise.resolve();
    },
    cancel: () => Promise.resolve(),
  };
  return { d: { queue, prepare: (_i, _j, c) => { cmds.push(c); }, changed: () => ['src/a.ts'], dir, newId: () => 'u1', out: (s) => { lines.push(s); } }, lines, cmds };
}

describe('check:pc', () => {
  it('builds tsc, eslint and vitest related for live changed files only', () => {
    const c = buildCheckCommand(['src/a.ts', 'gone.ts', 'README.md'], (p) => p !== 'gone.ts');
    expect(c).toContain('tsc -b');
    expect(c).toContain('eslint');
    expect(c).toContain('vitest related --run --passWithNoTests');
    expect(c).toContain('src/a.ts');
    expect(c).not.toContain('gone.ts');
    expect(c).not.toContain('README.md');
    expect(buildCheckCommand(['README.md'], () => true)).not.toContain('eslint');
  });
  it('renders into a unit-lane gate job without a gate command', () => {
    const { jobSh } = renderJob({ id: '20261130-010101-unit-abc123', lane: 'unit', kind: 'gate', checkCommand: buildCheckCommand(['src/it\'s.ts'], () => true), source: { sha: 'a'.repeat(40) }, command: [], env: {}, fetch: [], preflight: false });
    expect(jobSh).toContain('vitest related');
    expect(jobSh).not.toContain('gate:commit');
  });
  it('finds the first failing file:line in tsc, eslint and vitest output', () => {
    expect(firstFailure('x\nsrc/core/a.ts(12,5): error TS2322: bad\n')).toBe('src/core/a.ts:12');
    expect(firstFailure('/w/src/b.ts\n  7:3  error  no-undef  x\n')).toBe('src/b.ts:7');
    // real PC log (live run 2026-11-30): eslint prints the absolute path of the PC checkout
    expect(firstFailure('\n/home/hchan/tte-offload/lanes/unit/tamingTheElements/tools/ci/zz-break.ts\n  1:40  error  Unexpected \'debugger\' statement  no-debugger\n\n✖ 1 problem (1 error, 0 warnings)\n')).toBe('tools/ci/zz-break.ts:1');
    expect(firstFailure(' FAIL  tests/repo/x.test.ts > a\n ❯ tests/repo/x.test.ts:30:9\n')).toBe('tests/repo/x.test.ts:30');
    expect(firstFailure(' FAIL  tests/repo/x.test.ts > a\n')).toBe('tests/repo/x.test.ts');
    expect(firstFailure('all fine')).toBeNull();
  });
  it('green: exit 0, red: exit 1 with the first failure, not run: 94 with no Mac fallback', async () => {
    const g = mk();
    expect(await runCheckPc(g.d)).toBe(0);
    expect(g.lines.join('')).toContain('check:pc ran on: PC');
    expect(g.cmds[0]).toContain('tsc -b');
    const r = mk({ rc: 1, log: 'src/q.ts(3,1): error TS1005: x\n' });
    expect(await runCheckPc(r.d)).toBe(1);
    expect(r.lines.join('')).toContain('FIRST FAILURE: src/q.ts:3');
    for (const n of [mk({ ready: false }), mk({ rc: 94 }), mk({ rc: 95 })]) {
      expect(await runCheckPc(n.d)).toBe(94);
      expect(n.lines.join('')).not.toContain('Mac (fallback');
    }
  });
  it('parses --base', () => {
    expect(parseBase(['--base', 'abc'])).toBe('abc');
    expect(parseBase([])).toBe('main');
  });
});
