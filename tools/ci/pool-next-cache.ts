/**
 * `pool:check --next` verdict cache (idea stop-hook-none-quiet). `--next` takes about 25 s, far over the Stop hook's 10 s budget,
 * so it records how many builder candidates it found in <lock root>/next-cache.json; `.claude/hooks/stop-agent-pool.sh` reads the
 * file with sed. A fresh cache with launchable 0 means the hook's "launch N builders" order cannot be obeyed: the hook then blocks
 * once per distinct state instead of on every turn end (43 identical blocks on 2026-12-16).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const NEXT_CACHE_FILE = 'next-cache.json';

/** One line of JSON; `launchable` first so the hook's sed parse stays trivial. */
export function nextCacheText(launchable: number, nowMs: number): string {
  return `${JSON.stringify({ launchable, at: nowMs })}\n`;
}

/** Best effort: a failed write leaves the hook on its old behaviour (block while short). */
export function writeNextCache(lockRoot: string, launchable: number, nowMs: number): void {
  try {
    mkdirSync(lockRoot, { recursive: true });
    writeFileSync(join(lockRoot, NEXT_CACHE_FILE), nextCacheText(launchable, nowMs));
  } catch { /* cache only */ }
}
