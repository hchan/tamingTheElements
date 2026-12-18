import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): the "launch N" order obeys the load rules (coordinator-loop rule 3). load1 is injected via TTE_POOL_LOAD1. */
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, 'tte-stop-loadcap-'));
const hookRoot = buildHookRoot('exit 1'); // fast stub: not at cap, no pacing hold, disk unknown
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

let seq = 0;
function stop(load1: string, target: number): { status: number; err: string } {
  const dir = join(work, String(seq++));
  mkdirSync(join(dir, 'tasks', 'proj', 's1', 'tasks'), { recursive: true });
  mkdirSync(join(dir, 'locks'), { recursive: true });
  const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('TTE_')));
  const r = spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: 's1', stop_hook_active: false }), encoding: 'utf8', timeout: 60_000,
    env: {
      ...base, TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: join(dir, 'tasks'), TTE_POOL_TARGET: String(target), TTE_POOL_LOAD1: load1, TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: join(dir, 'locks'), CLAUDE_PROJECT_DIR: hookRoot, TTE_HANDOFF_DIR: join(work, 'handoff'),
    },
  });
  return { status: r.status ?? -1, err: r.stderr };
}

describe('Stop hook launch order under load', () => {
  it('load1 30: orders no launches', () => {
    const r = stop('30', 7);
    expect(r.status).toBe(0);
    expect(r.err).not.toMatch(/Launch \d+ builders/);
  });

  it('load1 24: orders one launch and names the cap and load1', () => {
    const r = stop('24', 7);
    expect(r.status).toBe(2);
    expect(r.err).toContain('Launch 1 builders');
    expect(r.err).toContain('Load cap: load1 24 allows at most 1 launch(es)');
  });

  it('load1 10: orders the missing count capped at 4', () => {
    const big = stop('10', 7);
    expect(big.err).toContain('Launch 4 builders');
    expect(big.err).toContain('Load cap: load1 10 allows at most 4 launch(es)');
    expect(stop('10', 3).err).toContain('Launch 3 builders');
  });
});
