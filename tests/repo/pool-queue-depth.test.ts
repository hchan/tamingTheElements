import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { showCoord } from '../../tools/ci/coord-state';
import { atCap, depthLine, launchCap, poolTarget, queueDepth, resolvePoolTarget, QUEUE_DEPTH_CAP } from '../../tools/ci/pool-queue-depth';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const dirs: string[] = [];
const tmp = (): string => { const d = mkdtempSync(join(scratchRoot(), 'tte-qd-')); dirs.push(d); return d; };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });
/** showCoord without real-machine reads (real worktree scan, real flake ledger). */
const show = (common: string, nowMs = Date.now()): string => showCoord(common, nowMs, join(common, 'none-ledger.json'), () => '(none)');

const waiter = (root: string, n: number): void => {
  const name = `cpu-wait-${String(process.pid + n)}`;
  mkdirSync(join(root, `${name}.lock`), { recursive: true });
  writeFileSync(join(root, `${name}.lock`, 'owner.json'), JSON.stringify({ pid: process.pid, startedAt: 1000 + n, cwd: '/w/x', cmd: 'gate' }));
};

describe('pool target precedence', () => {
  it('env beats file beats slots + 5; invalid falls through; clamps to 20', () => {
    expect(resolvePoolTarget(2, undefined, undefined)).toBe(7);
    expect(resolvePoolTarget(2, undefined, '10\n')).toBe(10);
    expect(resolvePoolTarget(2, '4', '10')).toBe(4);
    expect(resolvePoolTarget(2, 'x', '10')).toBe(10);
    expect(resolvePoolTarget(2, '', 'junk')).toBe(7);
    expect(resolvePoolTarget(2, undefined, '99')).toBe(20);
    expect(resolvePoolTarget(2, '99', undefined)).toBe(20);
  });
});

describe('cpu-slot queue depth in refill decisions', () => {
  it('counts live waiters; missing root is 0', () => {
    const root = tmp();
    expect(queueDepth(join(root, 'none'))).toBe(0);
    waiter(root, 1);
    expect(queueDepth(root)).toBe(1);
  });
  it('an unreadable root (a regular file) is -1 with a stderr WARN, not 0', () => {
    const f = join(tmp(), 'file');
    writeFileSync(f, 'x');
    const w = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(queueDepth(f)).toBe(-1);
      expect(String(w.mock.calls[0]?.[0])).toContain(`WARN pool-queue-depth: unreadable ${f}:`);
    } finally { w.mockRestore(); }
  });
  it('unknown depth: UNKNOWN line, not at cap, one launch at most', () => {
    expect(depthLine(-1, 3)).toContain('UNKNOWN');
    expect(atCap(-1)).toBe(false);
    expect(launchCap(5, -1)).toBe(1);
  });
  it('launchCap limits launches at the cap only', () => {
    expect(launchCap(5, QUEUE_DEPTH_CAP - 1)).toBe(5);
    expect(launchCap(5, QUEUE_DEPTH_CAP)).toBe(1);
  });
  it('coord:show prints depth next to load1', () => {
    const common = tmp();
    expect(show(common, 1)).toMatch(/== cpu-slot ==\nload1 [\d.]+, cpu-slot queue depth 0 \(cap 4\)/);
    expect(depthLine(3, 1.25)).toBe('load1 1.3, cpu-slot queue depth 3 (cap 4)');
  });
  it('Stop hook is silent at the cap (the queue is at its cap, no launch demand)', () => {
    const out = tmp();
    mkdirSync(join(out, 'proj', 's1', 'tasks'), { recursive: true });
    const locks = tmp();
    for (let i = 0; i < QUEUE_DEPTH_CAP; i++) waiter(locks, i);
    // The hook runs tsx under `perl alarm 5`; real tsx start-up exceeds that on a loaded machine and the alarm kill reads as "not at cap".
    // Run a scratch copy of the hook whose tsx stub ignores SIGALRM (an ignored signal survives exec) and then runs the real tsx.
    const repo = resolve(import.meta.dirname, '../..');
    const hr = tmp();
    mkdirSync(join(hr, '.claude/hooks'), { recursive: true });
    mkdirSync(join(hr, 'node_modules/.bin'), { recursive: true });
    writeFileSync(join(hr, '.claude/hooks/stop-agent-pool.sh'), readFileSync(join(repo, '.claude/hooks/stop-agent-pool.sh'), 'utf8'));
    writeFileSync(join(hr, 'node_modules/.bin/tsx'), `#!/bin/sh\ntrap '' ALRM\nexec "${join(repo, 'node_modules/.bin/tsx')}" "$@"\n`, { mode: 0o755 });
    symlinkSync(join(repo, 'tools'), join(hr, 'tools'));
    symlinkSync(join(repo, 'node_modules/tsx'), join(hr, 'node_modules/tsx'));
    const r = spawnSync('bash', [join(hr, '.claude/hooks/stop-agent-pool.sh')], {
      input: '{"session_id":"s1"}',
      env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_'))), TTE_AGENT_POOL: '1', CLAUDE_PROJECT_DIR: out, TTE_LOCK_ROOT: tmp(), TTE_AGENT_OUTPUT_ROOT: out,TTE_POOL_LOAD1: '0', TTE_POOL_BATTERY: '100', TTE_POOL_TARGET: '9', TTE_POOL_FAKE_FREE_GB: '500', TTE_CPU_LOCK_ROOT: locks, TTE_HANDOFF_DIR: out },
      encoding: 'utf8',
    });
    expect(r.status).toBe(0);
    expect(r.stderr).toBe('');
  });
});

describe('pool target follows cpu-slot capacity', () => {
  it('is slots + 5, capped at 20, and 20 when slots are off', () => {
    expect(poolTarget(2)).toBe(7);
    expect(poolTarget(4)).toBe(9);
    expect(poolTarget(20)).toBe(20);
    expect(poolTarget(0)).toBe(20);
  });
  it('--target prints it from TTE_CPU_SLOTS (default 2 -> 7)', () => {
    const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== 'TTE_POOL_TARGET'));
    const run = (slots?: string): string => spawnSync(resolve(import.meta.dirname, '../../node_modules/.bin/tsx'), ['tools/ci/pool-queue-depth.ts', '--target'], {
      cwd: resolve(import.meta.dirname, '../..'), encoding: 'utf8',
      env: { ...base, TTE_CPU_SLOTS: slots ?? '', TTE_POOL_TARGET_FILE: join(tmp(), 'absent.target') },
    }).stdout.trim();
    expect(run()).toBe('7');
    expect(run('3')).toBe('8');
  });
});

describe('Stop hook queue-depth spawn', () => {
  it('is bounded by an alarm so a hung tsx cannot stall the hook', () => {
    const hook = readFileSync(resolve(__dirname, '../../.claude/hooks/stop-agent-pool.sh'), 'utf8');
    const line = hook.split('\n').find((l) => l.includes('pool-queue-depth.ts --want')) ?? '';
    expect(line).toMatch(/perl -e 'alarm \d+; exec @ARGV'/);
  });
  it('the alarm wrapper kills a hanging command', () => {
    const t0 = Date.now();
    const r = spawnSync('perl', ['-e', 'alarm 1; exec @ARGV', 'sleep', '30']);
    expect(r.status === 0).toBe(false);
    expect(Date.now() - t0).toBeLessThan(10000);
  });
});
