import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): the pool-low order names the load-allowed launch count (load1 20-27 one, under 20 up to four) instead of the full gap. */
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, 'tte-stop-allowed-'));
const hookRoot = buildHookRoot('exit 1');
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

function order(load: string): string {
  const dir = join(work, load);
  mkdirSync(join(dir, 'tasks', 'proj', 's1', 'tasks'), { recursive: true });
  mkdirSync(join(dir, 'locks'), { recursive: true });
  const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('TTE_')));
  const r = spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: 's1', stop_hook_active: false }), encoding: 'utf8', timeout: 60_000,
    env: {
      ...base, TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: join(dir, 'tasks'), TTE_POOL_TARGET: '7', TTE_POOL_LOAD1: load, TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: join(dir, 'locks'), CLAUDE_PROJECT_DIR: hookRoot, TTE_HANDOFF_DIR: join(work, 'handoff'),
    },
  });
  return `${String(r.status)}|${r.stderr}`;
}

describe('Stop hook load-allowed launch count', () => {
  it('under load 20 orders up to four of the seven missing', () => {
    const o = order('10');
    expect(o).toContain('2|');
    expect(o).toContain('Launch 4 builders');
    expect(o).toContain('allows at most 4');
  });
  it('at load 26 orders exactly one', () => {
    const o = order('26');
    expect(o).toContain('Launch 1 builders');
    expect(o).toContain('allows at most 1');
  });
  it('at load 28 does not block', () => {
    expect(order('28').startsWith('0|')).toBe(true);
  });
});
