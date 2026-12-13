import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { writeGateResult, type GateResult } from '../../tools/ci/gate-result';

const dirs: string[] = [];
/** A throwaway repo under the worktree .scratch (writeGateResult takes cwd, so the real gate location is never touched). */
const mk = (): string => {
  mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
  const d = mkdtempSync(join(process.cwd(), '.scratch', 'grw-'));
  dirs.push(d);
  execFileSync('git', ['init', '-q'], { timeout: 60_000, cwd: d });
  execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'x'], { timeout: 60_000, cwd: d });
  return d;
};
const head = (d: string): string => execFileSync('git', ['rev-parse', 'HEAD'], { timeout: 60_000, cwd: d, encoding: 'utf8' }).trim();
const file = (d: string): string => join(d, '.scratch', 'gate-result.json');
const read = (d: string): Record<string, unknown> => JSON.parse(readFileSync(file(d), 'utf8')) as Record<string, unknown>;

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('writeGateResult', () => {
  it('round-trips every field of a green result', () => {
    const d = mk();
    const before = Date.now();
    writeGateResult(d, 'fast', 0, before - 5000);
    const r = read(d);
    expect(Object.keys(r).sort()).toEqual(['dirty', 'exit', 'finishedAt', 'gate', 'sha', 'startedAt']);
    expect(r).toMatchObject({ gate: 'fast', exit: 0, sha: head(d), dirty: false, startedAt: new Date(before - 5000).toISOString() });
    expect(Date.parse(r.finishedAt as string)).toBeGreaterThanOrEqual(before);
  });

  it('round-trips a red result with its exit code and a dirty tree', () => {
    const d = mk();
    writeFileSync(join(d, 'untracked.txt'), 'x');
    writeGateResult(d, 'commit', 3, 1000);
    expect(read(d)).toMatchObject({ gate: 'commit', exit: 3, sha: head(d), dirty: true, startedAt: '1970-01-01T00:00:01.000Z' });
  });

  it('records the failing file:line or detail on red when given', () => {
    const d = mk();
    writeGateResult(d, 'fast', 1, 0, 'src/x.ts:12 lint');
    expect(read(d)).toMatchObject({ exit: 1, detail: 'src/x.ts:12 lint' });
  });

  it('writes no detail key when none is given, and an old file without detail still parses', () => {
    const d = mk();
    writeGateResult(d, 'fast', 1, 0);
    expect(Object.keys(read(d))).not.toContain('detail');
    const old = '{"gate":"fast","sha":"abc","exit":0,"startedAt":"a","finishedAt":"b","dirty":false}';
    const r = JSON.parse(old) as GateResult;
    expect(r.detail).toBeUndefined();
    expect(r.exit).toBe(0);
  });

  it('a second write replaces the first and leaves no temp files', () => {
    const d = mk();
    writeGateResult(d, 'fast', 1, 0);
    writeGateResult(d, 'commit', 0, 2000);
    expect(read(d)).toMatchObject({ gate: 'commit', exit: 0, startedAt: '1970-01-01T00:00:02.000Z' });
    expect(readdirSync(join(d, '.scratch'))).toEqual(['gate-result.json']);
  });

  it('an unwritable .scratch writes nothing and does not throw (current "evidence only" behaviour)', () => {
    const d = mk();
    writeFileSync(join(d, '.scratch'), 'a file where the dir should be');
    expect(() => {
      writeGateResult(d, 'fast', 0, 0);
    }).not.toThrow();
    expect(existsSync(file(d))).toBe(false);
  });

  it('surfaces an unwritable directory instead of succeeding silently', () => {
    const d = mk();
    writeFileSync(join(d, '.scratch'), 'a file where the dir should be');
    const writes: string[] = [];
    const orig = process.stderr.write.bind(process.stderr);
    process.stderr.write = (s: string | Uint8Array): boolean => {
      writes.push(String(s));
      return true;
    };
    try {
      writeGateResult(d, 'fast', 0, 0);
    } finally {
      process.stderr.write = orig;
    }
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatch(/^gate-result: could not write \.scratch\/gate-result\.json: .+\n$/);
  });
});
