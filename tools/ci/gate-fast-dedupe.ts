/**
 * Single-flight and skip for `gate:fast` BEFORE it takes a cpu-slot (gate-fast-cpu-slot-tree-hash-dedupe). cpu-slot.ts calls
 * `dedupeFast` when the wrapped command is gate-fast.ts. Key = gate-cache.ts cacheKey (worktree tree hash incl. dirty files,
 * base tree, toolchain), so an edit changes the key and a dirty tree never reuses a stamp for other content.
 *   1. a green stamp for the key exists: print the earlier result, take no slot;
 *   2. an identical run is queued or running (in-flight lock `fast-run-<key>` held by a live pid): wait for it, then
 *      re-check the stamp and reuse it (no slot); if it failed or timed out, fall through and run normally;
 *   3. otherwise claim the in-flight lock, so identical requests queue behind this one, and release it after the run.
 * TTE_CPU_SLOTS is untouched. Bypass: `--force` or TTE_GATE_CACHE=0 (gate-cache.ts cacheDisabled).
 */
import { sleep } from '../sleep';
import { acquireLock, makeOwner, releaseLock } from './gate-locks';
import { cacheDisabled, cacheKey, hitLine, lookup, makeCtx, type Ctx, type Hit } from './gate-cache';

export const INFLIGHT_WAIT_MS = 30 * 60_000;
export const INFLIGHT_POLL_MS = 5_000;
export const INFLIGHT_MAX_AGE_MS = 40 * 60_000;

export interface DedupeDeps {
  lookup: () => Hit | undefined;
  /** True when this process now owns the in-flight lock. */
  claim: () => boolean;
  release: () => void;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  log: (msg: string) => void;
  pollMs?: number;
  timeoutMs?: number;
}
export type Dedupe = { kind: 'hit'; hit: Hit } | { kind: 'run'; release: () => void };

export async function dedupeLoop(d: DedupeDeps): Promise<Dedupe> {
  const deadline = d.now() + (d.timeoutMs ?? INFLIGHT_WAIT_MS);
  let told = false;
  for (;;) {
    const h = d.lookup();
    if (h) return { kind: 'hit', hit: h };
    if (d.claim()) {
      const again = d.lookup(); // the holder may have finished between the lookup and the claim
      if (again) {
        d.release();
        return { kind: 'hit', hit: again };
      }
      return { kind: 'run', release: d.release };
    }
    if (d.now() >= deadline) return { kind: 'run', release: () => undefined };
    if (!told) {
      told = true;
      d.log('gate:fast: an identical run (same tree, base, toolchain) is queued or running; waiting to reuse its result, no cpu-slot taken');
    }
    await d.sleep(d.pollMs ?? INFLIGHT_POLL_MS);
  }
}

export const isFastCmd = (cmd: readonly string[]): boolean => cmd.some((a) => /(^|\/)gate-fast\.ts$/.test(a));
const baseOf = (cmd: readonly string[]): string => {
  const i = cmd.indexOf('--base');
  return i >= 0 ? (cmd[i + 1] ?? 'HEAD~1') : 'HEAD~1';
};

/** Poll interval from the env: digits only and > 0, otherwise the default. */
export function pollMsFromEnv(raw: string | undefined): number {
  const n = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : 0;
  return n > 0 ? n : INFLIGHT_POLL_MS;
}

/** Real wiring for cpu-slot.ts: undefined when the cache is disabled or the base cannot be resolved. */
export async function dedupeFast(cmd: readonly string[], root: string, env: Record<string, string | undefined>, log: (m: string) => void, cwd: string = process.cwd()): Promise<Dedupe | undefined> {
  if (!isFastCmd(cmd) || cacheDisabled(cmd, env)) return undefined;
  const ctx: Ctx | undefined = makeCtx(cwd, baseOf(cmd));
  if (!ctx) return undefined;
  const name = `fast-run-${cacheKey(ctx.tree, ctx.baseTree, 'fast', ctx.fp)}`;
  const opts = { root, maxAgeMs: INFLIGHT_MAX_AGE_MS, log };
  const r = await dedupeLoop({
    lookup: () => lookup(ctx, 'fast'),
    claim: () => acquireLock(opts, name, makeOwner(cmd.join(' '))),
    release: () => {
      releaseLock(opts, name);
    },
    sleep,
    now: Date.now,
    log,
    pollMs: pollMsFromEnv(env['TTE_GATE_FAST_POLL_MS']),
  });
  if (r.kind === 'hit') log(hitLine('gate:fast', r.hit));
  return r;
}
