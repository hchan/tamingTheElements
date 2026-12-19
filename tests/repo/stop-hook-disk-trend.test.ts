import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): under about 10 GB free and falling (disk-guard trend log) it issues no launch order. */
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, 'tte-stop-trend-'));
const hookRoot = buildHookRoot('exit 1');
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

let seq = 0;
function run(freeGb: number, trend: string | undefined): { code: number; err: string } {
  const dir = join(work, String(seq++));
  mkdirSync(join(dir, 'tasks', 'proj', 's1', 'tasks'), { recursive: true });
  mkdirSync(join(dir, 'locks'), { recursive: true });
  mkdirSync(join(dir, 'bin'), { recursive: true });
  const kb = Math.round(freeGb * 1048576);
  writeFileSync(join(dir, 'bin', 'df'), `#!/bin/sh\necho 'Filesystem 1024-blocks Used Available Capacity Mounted'\necho '/dev/x 1000000000 1 ${String(kb)} 1% /'\n`);
  chmodSync(join(dir, 'bin', 'df'), 0o755);
  const log = join(dir, 'disk.log');
  if (trend !== undefined) writeFileSync(log, trend);
  const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('TTE_')));
  const r = spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: 's1', stop_hook_active: false }), encoding: 'utf8', timeout: 60_000,
    env: {
      ...base, PATH: `${join(dir, 'bin')}:${process.env.PATH ?? ''}`, DISK_GUARD_LOG: log,
      TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: join(dir, 'tasks'), TTE_POOL_TARGET: '5', TTE_POOL_LOAD1: '1', TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: join(dir, 'locks'), CLAUDE_PROJECT_DIR: hookRoot, TTE_HANDOFF_DIR: join(work, 'handoff'),
    },
  });
  return { code: r.status ?? -1, err: r.stderr };
}
const falling = '2026-12-19T01:00:00Z free=9G used=90% worktrees_removed=0\n2026-12-19T02:00:00Z free=7G used=92% worktrees_removed=0\n';
const rising = '2026-12-19T01:00:00Z free=7G used=90% worktrees_removed=0\n2026-12-19T02:00:00Z free=9G used=92% worktrees_removed=0\n';

describe('Stop hook disk trend', () => {
  it('under 10 GB and falling: no launch order, prints the GB and trend', () => {
    const r = run(8, falling);
    expect(r.code).toBe(0);
    expect(r.err).toContain('disk falling: 8 GB free');
    expect(r.err).toContain('9G -> 7G');
  });
  it('under 10 GB but rising still orders', () => {
    expect(run(8, rising).code).toBe(2);
  });
  it('above 10 GB and falling still orders', () => {
    expect(run(50, falling).code).toBe(2);
  });
  it('a missing trend log never skips the order', () => {
    expect(run(8, undefined).code).toBe(2);
  });
});
