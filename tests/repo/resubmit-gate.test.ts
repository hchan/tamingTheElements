import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { findBareRaw as findBare } from '../../.claude/hooks/bare-sleep-loop.mjs';
import { repoRoot as ROOT } from './helpers/repo-root';

const SCRIPT = join(ROOT, 'tools/ci/resubmit-gate.sh');
mkdirSync(join(ROOT, '.scratch'), { recursive: true });
const scratch = mkdtempSync(join(ROOT, '.scratch/resubmit-gate-'));
afterAll(() => { rmSync(scratch, { recursive: true, force: true }); });

function run(args: string[], cmd?: string) {
  return spawnSync('sh', [SCRIPT, ...args], {
    encoding: 'utf8',
    timeout: 15000,
    env: { ...process.env, ...(cmd ? { TTE_RESUBMIT_CMD: cmd } : {}) },
  });
}

describe('tools/ci/resubmit-gate.sh', () => {
  it('parses with sh -n', () => {
    expect(spawnSync('sh', ['-n', SCRIPT]).status).toBe(0);
  });

  it('prints usage and exits 2 without an argument', () => {
    const r = run([]);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('usage:');
  });

  it('is free of bare sleep wait loops and hardcoded hosts', () => {
    const text = readFileSync(SCRIPT, 'utf8');
    expect(findBare(text)).toBe(false);
    expect(text).not.toMatch(/\bssh\b|\d+\.\d+\.\d+\.\d+/);
  });

  it('logs rc and does not retry on a normal exit', () => {
    const wt = mkdtempSync(join(scratch, 'a-'));
    mkdirSync(join(wt, 'node_modules'));
    const r = run([wt], 'echo gate ran on: pc; exit 3');
    expect(r.status).toBe(3);
    const log = readFileSync(join(wt, '.scratch/resubmit.log'), 'utf8');
    expect(log).toContain('gate ran on: pc');
    expect(log.match(/rc=/g)).toHaveLength(1);
    expect(r.stdout).toMatch(/wait used \d+s/);
  });

  it('retries once on exit 75 and prints the wait used', () => {
    const wt = mkdtempSync(join(scratch, 'b-'));
    mkdirSync(join(wt, 'node_modules'));
    const marker = join(wt, 'seen');
    const r = run([wt], `if [ -f '${marker}' ]; then exit 0; fi; : > '${marker}'; exit 75`);
    expect(r.status).toBe(0);
    const log = readFileSync(join(wt, '.scratch/resubmit.log'), 'utf8');
    expect(log).toContain('rc=75');
    expect(log.trimEnd().endsWith('rc=0')).toBe(true);
    expect(r.stdout.match(/wait used \d+s/g)).toHaveLength(2);
    expect(existsSync(marker)).toBe(true);
  });
});
