import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { NEXT_CACHE_FILE, nextCacheText, writeNextCache } from '../../tools/ci/pool-next-cache';
import { buildHookRoot } from './helpers/hook-root';

/** Stop hook (stop-agent-pool.sh): with a fresh `pool:check --next` cache saying nothing is launchable it blocks once per state, not every turn. */
const scratch = resolve('.scratch');
mkdirSync(scratch, { recursive: true });
const work = mkdtempSync(join(scratch, 'tte-stop-none-'));
const hookRoot = buildHookRoot('exit 1'); // fast stub: not at cap, no pacing hold, disk unknown
afterAll(() => { rmSync(hookRoot, { recursive: true, force: true }); rmSync(work, { recursive: true, force: true }); });

let seq = 0;
function setup(cache?: string, ageMin = 0): { out: string; locks: string } {
  const dir = join(work, String(seq++));
  const locks = join(dir, 'locks');
  mkdirSync(join(dir, 'tasks', 'proj', 's1', 'tasks'), { recursive: true });
  mkdirSync(locks, { recursive: true });
  if (cache !== undefined) {
    const f = join(locks, NEXT_CACHE_FILE);
    writeFileSync(f, cache);
    const t = Date.now() / 1000 - ageMin * 60;
    utimesSync(f, t, t);
  }
  return { out: join(dir, 'tasks'), locks };
}

function stop(s: { out: string; locks: string }, active: boolean): number {
  const base = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_') && !k.startsWith('TTE_')));
  const r = spawnSync('bash', [join(hookRoot, '.claude/hooks/stop-agent-pool.sh')], {
    input: JSON.stringify({ session_id: 's1', stop_hook_active: active }), encoding: 'utf8', timeout: 60_000,
    env: {
      ...base, TTE_AGENT_POOL: '1', TTE_AGENT_OUTPUT_ROOT: s.out, TTE_POOL_TARGET: '5', TTE_POOL_LOAD1: '1', TTE_POOL_BATTERY: '90',
      TTE_SLO_DIR: join(work, 'no-slo'), TTE_LOCK_ROOT: s.locks, CLAUDE_PROJECT_DIR: hookRoot, TTE_HANDOFF_DIR: join(work, 'handoff'),
    },
  });
  return r.status ?? -1;
}

/** Exit codes of a user turn: the first stop, then continuations while the hook keeps blocking (at most 6). */
function turn(s: { out: string; locks: string }): number[] {
  const codes = [stop(s, false)];
  while (codes[codes.length - 1] === 2 && codes.length < 6) codes.push(stop(s, true));
  return codes;
}

describe('Stop hook with nothing launchable', () => {
  it('writes a one-line cache the hook can parse', () => {
    const d = join(work, 'w');
    writeNextCache(d, 0, 1234);
    expect(readFileSync(join(d, NEXT_CACHE_FILE), 'utf8')).toBe('{"launchable":0,"at":1234}\n');
  });

  it('without a cache keeps the old order: blocks up to 4 times per turn, every turn', () => {
    const s = setup();
    expect(turn(s)).toEqual([2, 2, 2, 2, 0]);
    expect(turn(s)).toEqual([2, 2, 2, 2, 0]);
  });

  it('with launchable 0 blocks once, then stays silent on later turns in the same state', () => {
    const s = setup(nextCacheText(0, 1000));
    expect(turn(s)).toEqual([2, 0]);
    expect(turn(s)).toEqual([0]);
    expect(turn(s)).toEqual([0]);
  });

  it('blocks once more after a new --next run (new cache time)', () => {
    const s = setup(nextCacheText(0, 1000));
    expect(turn(s)).toEqual([2, 0]);
    writeFileSync(join(s.locks, NEXT_CACHE_FILE), nextCacheText(0, 2000));
    expect(turn(s)).toEqual([2, 0]);
  });

  it('ignores a stale cache or one with launchable work', () => {
    expect(turn(setup(nextCacheText(0, 1000), 30))).toEqual([2, 2, 2, 2, 0]);
    expect(turn(setup(nextCacheText(2, 1000)))).toEqual([2, 2, 2, 2, 0]);
  });
});
