import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readEvidence } from '../../tools/ci/evidence';
import { collectVerdict, main, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { pendingStatus } from '../../tools/ci/nightly-status';

const SHA = 'd'.repeat(40);
let dir: string;

function deps(code: number): Deps {
  return {
    env: {},
    repo: join(dir, 'repo'),
    statusDir: join(dir, 'gate'),
    now: () => new Date('2026-12-11T03:00:00Z'),
    run: (cmd): RunResult => (cmd === 'git' ? { code: 0, stdout: `${SHA}\n`, stderr: '' } : { code, stdout: '', stderr: '' }),
    out: () => undefined,
    err: () => undefined,
  };
}

function collectExit(code: number): string[] {
  mkdirSync(join(dir, 'gate'), { recursive: true });
  writeFileSync(join(dir, 'gate', 'nightly-status.json'), JSON.stringify(pendingStatus(SHA, 'raw-1', '2026-12-11T02:00:00Z')));
  main(['collect'], deps(code));
  return readEvidence(join(dir, 'gate', 'evidence.jsonl')).filter((r) => r.check === 'e2e-full').map((r) => r.verdict);
}

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-infra-ev-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly collect without a report (slice 5j, shadow)', () => {
  it('collectVerdict maps exits through resultFromExit', () => {
    expect(collectVerdict('not-run', 93)).toBe('infra-lost');
    expect(collectVerdict('not-run', 94)).toBe('not-run');
    expect(collectVerdict('not-run', null)).toBe('not-run');
    expect(collectVerdict('pass', 0)).toBe('ok');
    expect(collectVerdict('red', 1)).toBe('red');
  });
  it('a lost job (exit 93) appends an infra-lost row', () => {
    expect(collectExit(93)).toEqual(['infra-lost']);
  });
  it('a busy PC (exit 95) appends a not-run row', () => {
    expect(collectExit(95)).toEqual(['not-run']);
  });
});
