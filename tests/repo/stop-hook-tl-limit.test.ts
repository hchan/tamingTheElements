import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): the per-call tsx limit in tl() comes from TTE_POOL_HOOK_TL_S (default 5 s). */
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, 'tte-stop-tl-'));
const log = join(work, 'tsx.log');
// The stub does not ignore SIGALRM: it logs "start", sleeps 2 s, logs "done". Killed by the alarm, "done" is never written.
const hookRoot = buildHookRoot(`echo start >> '${log}'\nsleep 2\necho done >> '${log}'\nexit 1`);
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

function run(env: Record<string, string>): string {
  rmSync(log, { force: true });
  const tasks = join(work, 'tasks', 'proj', 's1', 'tasks');
  mkdirSync(tasks, { recursive: true });
  const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('TTE_')));
  spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: 's1', stop_hook_active: false }), encoding: 'utf8', timeout: 60_000,
    env: {
      ...base, TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: join(work, 'tasks'), TTE_POOL_TARGET: '5', TTE_POOL_LOAD1: '1', TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: join(work, 'locks'), CLAUDE_PROJECT_DIR: hookRoot, TTE_HANDOFF_DIR: join(work, 'handoff'), ...env,
    },
  });
  return existsSync(log) ? readFileSync(log, 'utf8') : '';
}

describe('Stop hook tl() limit', () => {
  it('lets a 2 s tsx call finish under the default 5 s limit', () => {
    expect(run({}).split('\n')).toContain('done');
  });
  it('kills the call at TTE_POOL_HOOK_TL_S=1 before it finishes', () => {
    const out = run({ TTE_POOL_HOOK_TL_S: '1' }).split('\n');
    expect(out).toContain('start');
    expect(out).not.toContain('done');
  });
});
