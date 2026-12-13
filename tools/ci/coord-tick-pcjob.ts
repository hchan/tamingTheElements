// Pending PC job progress for the coord:tick PC line: tests done of total, tests per minute, rough ETA, parsed from a Playwright list-reporter log.
// Pure; an unreadable or unrecognised log yields undefined (the tick prints nothing extra).
const DONE_RE = /^\s*[✓✘x-]\s+(\d+)\s+\[[^\]]*\].*\(([\d.]+)(ms|s|m)\)\s*$/;
const TOTAL_RE = /Running (\d+) tests?\b/;

const toSeconds = (v: number, unit: string): number => (unit === 'ms' ? v / 1000 : unit === 'm' ? v * 60 : v);

export interface PcJobProgress {
  done: number;
  total: number | null;
  perMin: number | null;
  etaMin: number | null;
}

export function parsePcJobProgress(log: string | null | undefined): PcJobProgress | undefined {
  if (typeof log !== 'string' || log === '') return undefined;
  let done = 0;
  let secs = 0;
  let count = 0;
  for (const line of log.split('\n')) {
    const m = DONE_RE.exec(line);
    if (!m) continue;
    done = Math.max(done, Number(m[1]));
    secs += toSeconds(Number(m[2]), m[3] ?? 's');
    count += 1;
  }
  if (count === 0) return undefined;
  const total = Number(TOTAL_RE.exec(log)?.[1] ?? 0) || null;
  const perMin = secs > 0 ? (count * 60) / secs : null;
  const etaMin = total !== null && perMin !== null && total > done ? (total - done) / perMin : null;
  return { done, total, perMin, etaMin };
}

/** Time before the first test (checkout, install, build, browser launch) that is not stall. */
export const SETUP_ALLOWANCE_S = 300;
export const DEFAULT_TEST_TIMEOUT_S = 420;
export const MIN_STALL_BASE_S = 600;
export const STALL_MARGIN_S = 300;

const TIMEOUT_RE = /timeout of (\d+)ms exceeded/gi;
const START_RE = /^\s+(\d+)\s+\[[^\]]*\]\s+›\s+(\S[^(]*?)\s*$/;

export interface PcJobStall {
  idleS: number;
  stalled: boolean;
  current: string | null;
}

/** Idle = now - start - sum of finished test durations - setup allowance; stalled past max(longest timeout seen or 420 s, 10 min) + 5 min. Undefined without a usable log or start time. */
export function pcJobStall(log: string | null | undefined, startMs: number | null | undefined, nowMs: number): PcJobStall | undefined {
  if (typeof log !== 'string' || log === '' || typeof startMs !== 'number' || !Number.isFinite(startMs) || !Number.isFinite(nowMs)) return undefined;
  let finished = 0;
  let lastDone = 0;
  let current: string | null = null;
  let timeoutS = 0;
  for (const line of log.split('\n')) {
    const d = DONE_RE.exec(line);
    if (d) {
      finished += toSeconds(Number(d[2]), d[3] ?? 's');
      lastDone = Math.max(lastDone, Number(d[1]));
      continue;
    }
    const st = START_RE.exec(line);
    if (st && Number(st[1]) > lastDone) current = st[2] ?? null;
  }
  for (const m of log.matchAll(TIMEOUT_RE)) timeoutS = Math.max(timeoutS, Number(m[1]) / 1000);
  const idleS = Math.max(0, (nowMs - startMs) / 1000 - finished - SETUP_ALLOWANCE_S);
  const limit = Math.max(timeoutS || DEFAULT_TEST_TIMEOUT_S, MIN_STALL_BASE_S) + STALL_MARGIN_S;
  return { idleS, stalled: idleS > limit, current };
}

/** `STALLED idle 25m` and/or `now <spec> 3m`; undefined when there is nothing to add. */
export function pcJobStallText(log: string | null | undefined, startMs: number | null | undefined, nowMs: number): string | undefined {
  const r = pcJobStall(log, startMs, nowMs);
  if (!r) return undefined;
  const parts: string[] = [];
  if (r.stalled) parts.push(`STALLED idle ${String(Math.round(r.idleS / 60))}m`);
  if (r.current) parts.push(`now ${r.current.slice(0, 60)} ${String(Math.max(1, Math.round(r.idleS / 60)))}m`);
  return parts.length ? parts.join(', ') : undefined;
}

/** `pc job: 412/1900 tests, 38/min, eta 39m` (parts drop out when unknown); undefined when nothing is parseable. */
export function pcJobLine(log: string | null | undefined, startMs?: number | null, nowMs: number = Date.now()): string | undefined {
  const p = parsePcJobProgress(log);
  if (!p) return undefined;
  const parts = [`${String(p.done)}${p.total !== null ? `/${String(p.total)}` : ''} tests`];
  if (p.perMin !== null) parts.push(`${String(Math.round(p.perMin))}/min`);
  if (p.etaMin !== null) parts.push(`eta ${String(Math.round(p.etaMin))}m`);
  let extra: string | undefined;
  try { extra = pcJobStallText(log, startMs, nowMs); } catch { /* print nothing extra */ }
  if (extra) parts.push(extra);
  return `pc job: ${parts.join(', ')}`;
}
