/**
 * `pool:check --next` speed and PC-queue safety (idea pool-next-fast-and-pc-queue-defer-1220).
 * (1) The whole output of `--next` (about 45 s at load) is cached 60 s in a gitignored file, so repeated calls in one tick return at once.
 * (2) `pc-queue: N deep` comes from the router's probe cache (`queued` per lane); above PC_QUEUE_DEFER briefs whose first gate is check:pc are deferred.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const NEXT_TTL_MS = 60_000;
/** ESTIMATE, not measured: above this many queued PC jobs a check:pc brief only deepens the queue. */
export const PC_QUEUE_DEFER = 5;

interface Entry { key: string; at: number; code: number; lines: readonly string[] }

/** The cached `--next` result when it is for the same key (argv, HEAD of main, branch) and younger than the TTL. */
export function readNextOutput(file: string, key: string, now: number, ttlMs = NEXT_TTL_MS): { code: number; lines: string[] } | undefined {
  try {
    const e = JSON.parse(readFileSync(file, 'utf8')) as Entry;
    if (e.key !== key || typeof e.at !== 'number' || !Array.isArray(e.lines) || typeof e.code !== 'number') return undefined;
    if (now - e.at > ttlMs || e.at > now + 5000) return undefined;
    return { code: e.code, lines: [...e.lines] };
  } catch { return undefined; }
}

/** Best effort. */
export function writeNextOutput(file: string, key: string, now: number, code: number, lines: readonly string[]): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify({ key, at: now, code, lines } satisfies Entry)}\n`);
  } catch { /* cache only */ }
}

/** Total jobs waiting in the router's lanes, from a probe record's `queued` block; undefined when unknown. */
export function pcQueueDepth(probe: { queued?: Record<string, unknown> } | undefined): number | undefined {
  const q = probe?.queued;
  if (!q || typeof q !== 'object') return undefined;
  let n = 0;
  for (const v of Object.values(q)) if (typeof v === 'number' && v > 0) n += v;
  return n;
}

export const pcQueueLine = (n: number | undefined): string => (n === undefined ? 'pc-queue: unknown' : `pc-queue: ${String(n)} deep`);

/** True when the first gate command named in the brief text is check:pc. */
export function firstStepCheckPc(text: string): boolean {
  const m = /\b(check:pc|check:builder|gate:fast|gate:commit|e2e:smoke|pnpm e2e)\b/.exec(text);
  return m?.[1] === 'check:pc';
}

/** Splits candidates: with a queue deeper than PC_QUEUE_DEFER the check:pc-first ones are deferred, one `defer (PC queue N>5)` line each. */
export function deferDeepQueue<T extends { slug: string }>(
  cands: readonly T[], depth: number | undefined, ideaText: (slug: string) => string,
): { shown: T[]; lines: string[] } {
  if (depth === undefined || depth <= PC_QUEUE_DEFER) return { shown: [...cands], lines: [] };
  const shown: T[] = [];
  const lines: string[] = [];
  for (const c of cands) {
    if (firstStepCheckPc(ideaText(c.slug))) lines.push(`${c.slug}: defer (PC queue ${String(depth)}>${String(PC_QUEUE_DEFER)})`);
    else shown.push(c);
  }
  return { shown, lines };
}
