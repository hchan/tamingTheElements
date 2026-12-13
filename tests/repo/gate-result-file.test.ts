import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildGateResult, isStale, withGateResult } from '../../tools/ci/gate-result';

describe('gate result file', () => {
  it('builds the shape with an injected clock', () => {
    const r = buildGateResult({ gate: 'fast', sha: 'abc', exit: 0, startedMs: 0, now: () => 1000, dirty: false });
    expect(r).toEqual({ gate: 'fast', sha: 'abc', exit: 0, startedAt: '1970-01-01T00:00:00.000Z', finishedAt: '1970-01-01T00:00:01.000Z', dirty: false });
  });
  it('detects a stale sha', () => {
    expect(isStale({ sha: 'abc' }, 'abc')).toBe(false);
    expect(isStale({ sha: 'abc' }, 'def')).toBe(true);
  });
});

describe('withGateResult (gate:commit writes the result on every exit path)', () => {
  const mk = (): string => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    const d = mkdtempSync(join(process.cwd(), '.scratch', 'gr-'));
    execFileSync('git', ['init', '-q'], { timeout: 60_000, cwd: d });
    execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'x'], { timeout: 60_000, cwd: d });
    return d;
  };
  const read = (d: string): { gate: string; exit: number; sha: string } => JSON.parse(readFileSync(join(d, '.scratch', 'gate-result.json'), 'utf8')) as { gate: string; exit: number; sha: string };
  it('writes the returned exit code', async () => {
    const d = mk();
    expect(await withGateResult(d, 'commit', () => Promise.resolve(3))).toBe(3);
    expect(read(d)).toMatchObject({ gate: 'commit', exit: 3 });
    rmSync(d, { recursive: true, force: true });
  });
  it('writes exit 1 and rethrows when the run throws', async () => {
    const d = mk();
    await expect(withGateResult(d, 'commit', () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(read(d)).toMatchObject({ gate: 'commit', exit: 1 });
    rmSync(d, { recursive: true, force: true });
  });
  it('gate.ts routes the commit kind through withGateResult', () => {
    expect(readFileSync('tools/ci/gate.ts', 'utf8')).toMatch(/withGateResult\(cwd, 'commit'/);
  });
});
