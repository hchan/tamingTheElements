import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readEvidence } from '../../tools/ci/evidence';
import { recordGateEvidence } from '../../tools/ci/gate-evidence';
import { resultFromExit } from '../../tools/ci/result';

describe('resultFromExit', () => {
  it('maps 0 to a full ok', () => { expect(resultFromExit(0)).toEqual({ verdict: 'ok', coverage: 'full' }); });
  it.each([89, 94, 95, 96, 9, 130])('maps %i to not-run, never proof', (c) => { expect(resultFromExit(c).verdict).toBe('not-run'); });
  it.each([3, 92, 93, 124, 255])('maps %i to infra-lost', (c) => { expect(resultFromExit(c).verdict).toBe('infra-lost'); });
  it('maps router usage codes to usage', () => { expect(resultFromExit(2).verdict).toBe('usage'); });
  it('maps other nonzero codes to a full red', () => { expect(resultFromExit(1)).toEqual({ verdict: 'red', coverage: 'full' }); });
  it('keeps ranOn', () => { expect(resultFromExit(0, 'pc').ranOn).toBe('pc'); });
});

describe('recordGateEvidence', () => {
  let dir: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'gate-evidence-'));
    const g = (...a: string[]): void => { execFileSync('git', a, { timeout: 60_000, cwd: dir, stdio: 'ignore' }); };
    g('init', '-q');
    g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
  const rows = (): ReturnType<typeof readEvidence> => readEvidence(join(dir, '.git', 'tte-gate', 'evidence.jsonl'));

  it('appends one row with sha, tree, check, verdict, coverage, ranOn, logRef', () => {
    recordGateEvidence(dir, 'gate-commit', 0);
    const sha = execFileSync('git', ['rev-parse', 'HEAD'], { timeout: 60_000, cwd: dir, encoding: 'utf8' }).trim();
    expect(rows()).toEqual([expect.objectContaining({ sha, check: 'gate-commit', verdict: 'ok', coverage: 'full', ranOn: 'mac-gate' })]);
    expect(rows()[0]?.logRef).toContain('gate-logs');
  });
  it('records a router not-run exit as not-run', () => {
    recordGateEvidence(dir, 'e2e-specs', 95);
    expect(rows()[0]).toEqual(expect.objectContaining({ verdict: 'not-run', coverage: 'partial' }));
  });
  it('downgrades an ok on a dirty tree to partial', () => {
    writeFileSync(join(dir, 'dirty.txt'), 'x');
    recordGateEvidence(dir, 'gate-commit', 0);
    expect(rows()[0]).toEqual(expect.objectContaining({ verdict: 'ok', coverage: 'partial' }));
  });
  it('never throws outside a repo', () => {
    expect(() => { recordGateEvidence(join(dir, 'nope'), 'gate-commit', 0); }).not.toThrow();
  });
});
