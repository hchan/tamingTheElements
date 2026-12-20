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
    timeout: 30000,
    env: { ...process.env, TTE_RESUBMIT_PROBE_CMD: 'true', TTE_RESUBMIT_WAIT_SEC: '5', ...(cmd ? { TTE_RESUBMIT_CMD: cmd } : {}) },
  });
}

describe('tools/ci/resubmit-gate.sh', () => {
  it('parses with sh -n', () => {
    expect(spawnSync('sh', ['-n', SCRIPT], { timeout: 15000 }).status).toBe(0);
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

  it('appends failing test lines from the parser to the log on a red run', () => {
    const wt = mkdtempSync(join(scratch, 'f-'));
    mkdirSync(join(wt, 'node_modules'));
    const r = run([wt], "echo ' FAIL  tests/repo/foo.test.ts > foo > does a thing'; exit 1");
    expect(r.status).toBe(1);
    expect(readFileSync(join(wt, '.scratch/resubmit.log'), 'utf8')).toContain('  failing: tests/repo/foo.test.ts > foo > does a thing');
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
    expect(log.includes('rc=0\n')).toBe(true);
    expect(r.stdout.match(/wait used \d+s/g)).toHaveLength(2);
    expect(existsSync(marker)).toBe(true);
  });
});

describe('resubmit-gate.sh gate-result.json', () => {
  function repoWt(name: string): string {
    const wt = mkdtempSync(join(scratch, `${name}-`));
    mkdirSync(join(wt, 'node_modules'));
    const g = (...a: string[]) => spawnSync('git', a, { cwd: wt, encoding: 'utf8', timeout: 15000 });
    g('init', '-q');
    g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
    return wt;
  }
  const head = (wt: string) => spawnSync('git', ['rev-parse', 'HEAD'], { cwd: wt, encoding: 'utf8', timeout: 15000 }).stdout.trim();
  const result = (wt: string) => JSON.parse(readFileSync(join(wt, '.scratch/gate-result.json'), 'utf8')) as { exit: number; sha: string };

  it('writes {exit, sha} for a failing gate', () => {
    const wt = repoWt('c');
    expect(run([wt], 'exit 3').status).toBe(3);
    expect(result(wt)).toMatchObject({ exit: 3, sha: head(wt) });
  });

  it('records the final exit after an rc 75 retry', () => {
    const wt = repoWt('d');
    const marker = join(wt, 'seen');
    expect(run([wt], `if [ -f '${marker}' ]; then exit 0; fi; : > '${marker}'; exit 75`).status).toBe(0);
    expect(result(wt)).toMatchObject({ exit: 0, sha: head(wt) });
  });
});
