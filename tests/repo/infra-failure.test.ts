import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { classifyInfraFailure, infraFailureLine } from '../../tools/ci/infra-failure';
import { runOnPc, type PcDeps } from '../../tools/ci/gate-pc';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

describe('classifyInfraFailure', () => {
  it('names each infra signature', () => {
    expect(classifyInfraFailure('x\ntar: Write error\n')).toBe('tar: Write error');
    expect(classifyInfraFailure('tar: foo: Cannot write: No space left on device')).toBe('no space left on device');
    expect(classifyInfraFailure('ssh: connect to host x port 22: Connection refused\nexit status 255')).toBe('ssh exit 255');
    expect(classifyInfraFailure('ssh exited with 255')).toBe('ssh exit 255');
  });
  it('leaves real test failures alone', () => {
    expect(classifyInfraFailure('FAIL tests/repo/a.test.ts\nexpected 255 to be 3')).toBeUndefined();
    expect(classifyInfraFailure('')).toBeUndefined();
    expect(classifyInfraFailure('probe via ssh ok\nFAIL tests/repo/x.test.ts\nnode exited with 255')).toBeUndefined();
  });
  it('only looks at the tail', () => {
    const log = `tar: Write error\n${'ok\n'.repeat(500)}`;
    expect(classifyInfraFailure(log)).toBeUndefined();
  });
  it('formats the line', () => {
    expect(infraFailureLine('tar: Write error')).toBe('gate infra failure: tar: Write error (not a test red)');
  });
});

describe('gate:fast PC relay', () => {
  let dir: string;
  beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'infra-')); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const run = async (log: string, rc: number): Promise<{ rc: number | undefined; out: string }> => {
    const lines: string[] = [];
    const queue: GateQueue = {
      ready: () => Promise.resolve(true), submit: (id) => Promise.resolve(`raw-${id}`), poll: () => Promise.resolve(rc),
      fetch: (_id, dest) => { mkdirSync(dest, { recursive: true }); writeFileSync(join(dest, 'output.log'), log); return Promise.resolve(); },
      cancel: () => Promise.resolve(),
    };
    const d: PcDeps = { queue, prepare: () => undefined, sha: 'abc1234def', dir, newId: () => 'u1', out: (s) => { lines.push(s); } };
    return { rc: await runOnPc(d), out: lines.join('') };
  };
  it('prints the infra line on a tar write error and keeps exit 1', async () => {
    const r = await run('tar: Write error\n', 128);
    expect(r.rc).toBe(1);
    expect(r.out).toContain('gate infra failure: tar: Write error (not a test red)');
  });
  it('prints the last 40 log lines of a failed job and none for a pass', async () => {
    const log = Array.from({ length: 100 }, (_, i) => `line ${String(i + 1)}`).join('\n') + '\n';
    const r = await run(log, 1);
    expect(r.rc).toBe(1);
    expect(r.out).toContain('line 100');
    expect(r.out).toContain('line 61');
    expect(r.out).not.toContain('line 60\n');
    expect((await run(log, 0)).out).not.toContain('line 100');
  });
  it('prints no infra line for an ordinary red or a pass', async () => {
    expect((await run('FAIL a.test.ts\n', 1)).out).not.toContain('infra');
    expect((await run('tar: Write error\n', 0)).out).not.toContain('infra');
  });
});
