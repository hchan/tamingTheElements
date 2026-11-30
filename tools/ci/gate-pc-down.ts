/**
 * Fail-fast check for the PC placement of `gate:fast` (idea gate-fast-pc-down-fail-fast). Before shipping a job to the PC,
 * look at a cached `pc:probe` (60 s TTL, 15 s for a down; shared by all worktrees) or take one probe (3 tries, 45 s reach cap plus up to 20 s for the optional detail script, 65 s worst case). PC down: exit 94 with one line,
 * never the Mac (owner rule: a down PC is waited out, not worked around) and never a host, address, user or alias.
 * Only a measured `down` stops the run; busy, broken or an unknown state go on to the normal path.
 */
import { spawnSync } from 'node:child_process';
import type { PcView } from './pc-decide';
import { PROBE_TOTAL_MS, cacheFile, keyOf, probe, readCache, writeCache, type Probe } from './pc-probe';
import { flagFileFor, flagVerdict } from './pc-flag';
import type { Remote } from './pc-remote';

export const EXIT_PC_DOWN = 94;
export const PC_DOWN_LINE = 'PC down (unreachable): not running; do not fall back to the Mac (owner rule); retry later';
export const PROBE_TTL_SEC = 60;
export const PROBE_TIMEOUT_MS = PROBE_TOTAL_MS; // same 3-try budget as pc:probe (one source of truth)

/** Pure verdict: the exit code to stop with (and its line), or undefined to carry on. */
export function pcDownVerdict(view: PcView | undefined): { code: number; line: string } | undefined {
  return view?.state === 'down' ? { code: EXIT_PC_DOWN, line: PC_DOWN_LINE } : undefined;
}

export interface DownDeps {
  /** Cached probe younger than the TTL, if any. */
  cached(): PcView | undefined;
  /** One fresh probe (stored by the caller's implementation). */
  fresh(): Promise<PcView>;
  /** Fresh unreachable flag written by `pc:probe` (see pc-flag.ts), if any: stops the run without a probe. */
  flag?(): { code: number; line: string } | undefined;
}

/** Cached probe first; a fresh probe only on a cache miss; a throwing probe never blocks the gate. */
export async function checkPcDown(d: DownDeps): Promise<{ code: number; line: string } | undefined> {
  const flagged = d.flag?.();
  if (flagged) return flagged;
  let view = d.cached();
  if (!view) {
    try {
      view = await d.fresh();
    } catch {
      return undefined;
    }
  }
  return pcDownVerdict(view);
}

type Env = Readonly<Record<string, string | undefined>>;

export function realDownDeps(cwd: string, env: Env = process.env): DownDeps | undefined {
  const fromEnv = env['TTE_REMOTE']?.trim();
  const r = fromEnv ? undefined : spawnSync('git', ['config', '--get', 'tte.remote'], { cwd, encoding: 'utf8' });
  const alias = fromEnv || (r?.status === 0 ? r.stdout.trim() : '');
  if (!alias) return undefined;
  const file = cacheFile(cwd);
  const remote: Remote = { alias, distro: env['TTE_REMOTE_DISTRO'] || 'Ubuntu', ssh: env['TTE_SSH'] || 'ssh' };
  return {
    flag: () => flagVerdict(flagFileFor(file), Date.now(), keyOf(alias)),
    cached: () => readCache(file, Date.now(), PROBE_TTL_SEC, keyOf(alias)),
    fresh: async () => {
      const p: Probe = await probe(remote, { timeoutMs: PROBE_TIMEOUT_MS });
      writeCache(file, p);
      return p;
    },
  };
}
