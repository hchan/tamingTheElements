/**
 * `pool:check --next` speed and PC-queue safety (idea pool-next-fast-and-pc-queue-defer-1220).
 * (1) The whole output of `--next` (about 45 s at load) is cached 60 s in a gitignored file, so repeated calls in one tick return at once.
 * (2) `pc-queue: N deep` comes from the router's probe cache (`queued` per lane); above PC_QUEUE_DEFER briefs whose first gate is check:pc are deferred.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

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

/** Brief text that needs the PC (e2e specs, Playwright or real-game screenshots). */
export const needsPc = (text: string): boolean => /\be2e\b|screenshot|playwright/i.test(text);

/**
 * `--next` with the PC not usable (probe `busy`, `down` or `broken`): drops candidates whose idea text needs the PC and counts them.
 * `state` undefined (no fresh probe) hides nothing. `ideaText` and the probe are injected so tests never touch ssh.
 */
export function hidePcBound<T extends { slug: string }>(
  cands: readonly T[], state: string | undefined, ideaText: (slug: string) => string,
): { shown: T[]; hidden: number } {
  if (state === undefined || state === 'up') return { shown: [...cands], hidden: 0 };
  const shown = cands.filter((c) => !needsPc(ideaText(c.slug)));
  return { shown, hidden: cands.length - shown.length };
}

/**
 * Runs `run` (the `--next` body, which prints with console.log) through the 60 s output cache.
 * No cache under VITEST or with TTE_POOL_NEXT_NO_CACHE (tests spawn the CLI against changing fixtures).
 */
export function cachedNext(argv: readonly string[], common: string, gitRaw: (a: string[]) => string, run: () => number): number {
  if (process.env.TTE_POOL_NEXT_NO_CACHE || process.env.VITEST) return run();
  const file = process.env.TTE_POOL_NEXT_CACHE_FILE || join(dirname(common), '.scratch', 'pool-next-output-cache.json');
  let key = '';
  try { key = `${argv.join(' ')}|${resolve(gitRaw(['rev-parse', '--show-toplevel']).trim())}|${gitRaw(['rev-parse', 'main', 'HEAD']).trim().replace(/\s+/g, '+')}`; } catch { return run(); }
  const hit = readNextOutput(file, key, Date.now());
  if (hit) { for (const l of hit.lines) console.log(l); return hit.code; }
  const captured: string[] = [];
  const realLog = console.log;
  console.log = (...a: unknown[]): void => { captured.push(a.map(String).join(' ')); realLog(...a); };
  let rc: number;
  try { rc = run(); } finally { console.log = realLog; }
  writeNextOutput(file, key, Date.now(), rc, captured);
  return rc;
}
