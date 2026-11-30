/**
 * Gate fallback log (owner 2026-11-30): every time an extra fallback in the gate process fires it appends one JSON line
 * `{ts, id, trigger, outcome}` to `$HOME/claudetmp/gate-fallbacks.jsonl` (override: TTE_GATE_FALLBACK_LOG), so the owner can
 * later decide which fallback to remove or improve. `pnpm fallbacks:report` counts uses per id. Logging never throws.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const FALLBACK_LOG_ENV = 'TTE_GATE_FALLBACK_LOG';
export const FALLBACK_IDS = ['red-classify', 'status-fallback'] as const;
export type FallbackId = (typeof FALLBACK_IDS)[number];
export type FallbackEntry = { ts: string; id: FallbackId; trigger: string; outcome: string };
type Env = Readonly<Record<string, string | undefined>>;

/** Log file: the env override, else `$HOME/claudetmp/gate-fallbacks.jsonl`, else null (no HOME: nothing is written). */
export function fallbackLogFile(env: Env): string | null {
  if (env[FALLBACK_LOG_ENV]) return env[FALLBACK_LOG_ENV] ?? null;
  return env['HOME'] ? `${env['HOME']}/claudetmp/gate-fallbacks.jsonl` : null;
}

/** Append one line; returns whether it was written. Single-line, so concurrent appends do not interleave. */
export function logFallback(env: Env, e: Omit<FallbackEntry, 'ts'>, now: Date = new Date()): boolean {
  try {
    const file = fallbackLogFile(env);
    if (!file) return false;
    mkdirSync(dirname(file), { recursive: true });
    const entry: FallbackEntry = { ts: now.toISOString(), id: e.id, trigger: e.trigger.replace(/\s+/g, ' ').slice(0, 300), outcome: e.outcome.replace(/\s+/g, ' ').slice(0, 300) };
    appendFileSync(file, `${JSON.stringify(entry)}\n`);
    return true;
  } catch {
    return false;
  }
}

/** Parse jsonl text; malformed lines are skipped. */
export function parseFallbacks(text: string): FallbackEntry[] {
  const out: FallbackEntry[] = [];
  for (const l of text.split('\n')) {
    if (!l.trim()) continue;
    try {
      const j = JSON.parse(l) as Partial<FallbackEntry>;
      if (typeof j.id === 'string' && typeof j.ts === 'string') out.push({ ts: j.ts, id: j.id as FallbackId, trigger: String(j.trigger ?? ''), outcome: String(j.outcome ?? '') });
    } catch { /* skip */ }
  }
  return out;
}

export function readFallbacks(env: Env): FallbackEntry[] {
  const file = fallbackLogFile(env);
  return file && existsSync(file) ? parseFallbacks(readFileSync(file, 'utf8')) : [];
}

/** Report text: one line per known id (zero included) with count, last use and the commonest outcome, then unknown ids. */
export function reportLines(entries: readonly FallbackEntry[]): string[] {
  const ids = [...FALLBACK_IDS, ...new Set(entries.map((e) => e.id).filter((i) => !(FALLBACK_IDS as readonly string[]).includes(i)))];
  return ids.map((id) => {
    const mine = entries.filter((e) => e.id === id);
    const byOutcome = new Map<string, number>();
    for (const e of mine) byOutcome.set(e.outcome, (byOutcome.get(e.outcome) ?? 0) + 1);
    const top = [...byOutcome.entries()].sort((a, b) => b[1] - a[1])[0];
    return `${id}: ${String(mine.length)} use${mine.length === 1 ? '' : 's'}${mine.length > 0 ? `, last ${mine.at(-1)?.ts ?? '-'}, most common outcome "${top?.[0] ?? '-'}" (${String(top?.[1] ?? 0)})` : ''}`;
  });
}

if (process.argv[1]?.endsWith('fallback-log.ts')) {
  const file = fallbackLogFile(process.env);
  process.stdout.write(`gate fallbacks (${file ?? 'no log file'}):\n${reportLines(readFallbacks(process.env)).join('\n')}\n`);
}
