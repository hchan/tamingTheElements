import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { classifyGate, shouldRetry } from '../../tools/ci/resubmit-gate-decide';
import { repoRoot as ROOT } from './helpers/repo-root';

const SCRIPT = join(ROOT, 'tools/ci/resubmit-gate.sh');
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/resubmit-retry-'));
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

describe('resubmit-gate-decide (pure)', () => {
  it('classifies exit codes', () => {
    expect(classifyGate(0, '')).toBe('ok');
    expect(classifyGate(94, '')).toBe('pc-down');
    expect(classifyGate(1, '')).toBe('test-fail');
    expect(classifyGate(3, '')).toBe('other');
  });

  it('tells a fast load refusal from a real cpu-slot timeout', () => {
    expect(classifyGate(75, 'cpu-slot: load 40 above cap, command NOT run')).toBe('load-refusal');
    expect(classifyGate(75, 'cpu-slot: wait timed out after 180 s, command NOT run')).toBe('cpu-timeout');
  });

  it('retries once on 94 and 75 only', () => {
    for (const k of ['pc-down', 'cpu-timeout', 'load-refusal'] as const) {
      expect(shouldRetry(k, 1)).toBe(true);
      expect(shouldRetry(k, 2)).toBe(false);
    }
    for (const k of ['ok', 'test-fail', 'other'] as const) expect(shouldRetry(k, 1)).toBe(false);
  });
});

describe('resubmit-gate.sh retry on 94 and 75', () => {
  function run(wt: string, cmd: string) {
    return spawnSync('sh', [SCRIPT, wt], {
      encoding: 'utf8',
      timeout: 60000,
      env: { ...process.env, TTE_RESUBMIT_CMD: cmd, TTE_RESUBMIT_PROBE_CMD: 'true', TTE_RESUBMIT_WAIT_SEC: '5' },
    });
  }
  const mk = (n: string) => {
    const wt = mkdtempSync(join(scratch, `${n}-`));
    mkdirSync(join(wt, 'node_modules'));
    return wt;
  };
  const log = (wt: string) => readFileSync(join(wt, '.scratch/resubmit.log'), 'utf8');

  it('retries once after rc=94 and ends rc=0, logging retry 1', () => {
    const wt = mk('a');
    const m = join(wt, 'seen');
    const r = run(wt, `if [ -f '${m}' ]; then exit 0; fi; : > '${m}'; exit 94`);
    expect(r.status).toBe(0);
    expect(log(wt)).toContain('retry 1');
    expect(log(wt)).toContain('rc=94');
  });

  it('gives up after a second rc=94 (one retry only)', () => {
    const wt = mk('b');
    expect(run(wt, 'exit 94').status).toBe(94);
    expect(log(wt).match(/retry 1/g)).toHaveLength(1);
    expect(log(wt).split('\n').filter((l) => l === 'rc=94')).toHaveLength(2);
  });

  it('logs a fast load refusal apart from a timeout', () => {
    const a = mk('c');
    run(a, 'exit 75');
    expect(log(a)).toContain('fast load refusal');
    const b = mk('d');
    run(b, 'echo "cpu-slot: wait timed out after 180 s, command NOT run" >&2; exit 75');
    expect(log(b)).toContain('wait timed out');
    expect(log(b)).not.toContain('fast load refusal');
  });

  it('prints the first failing test on rc=1 without retrying', () => {
    const wt = mk('e');
    const r = run(wt, 'echo " FAIL  tests/repo/foo.test.ts > a > b"; echo " FAIL  tests/repo/bar.test.ts > c"; exit 1');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('first failing test: tests/repo/foo.test.ts > a > b');
    expect(r.stdout).not.toContain('bar.test.ts');
    expect(log(wt)).not.toContain('retry 1');
  });

  it('sets TTE_CPU_LOAD_WAIT=1 for the gate command', () => {
    const wt = mk('f');
    run(wt, 'echo load_wait=$TTE_CPU_LOAD_WAIT');
    expect(log(wt)).toContain('load_wait=1');
  });
});
