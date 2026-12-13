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

/** `pc job: 412/1900 tests, 38/min, eta 39m` (parts drop out when unknown); undefined when nothing is parseable. */
export function pcJobLine(log: string | null | undefined): string | undefined {
  const p = parsePcJobProgress(log);
  if (!p) return undefined;
  const parts = [`${String(p.done)}${p.total !== null ? `/${String(p.total)}` : ''} tests`];
  if (p.perMin !== null) parts.push(`${String(Math.round(p.perMin))}/min`);
  if (p.etaMin !== null) parts.push(`eta ${String(Math.round(p.etaMin))}m`);
  return `pc job: ${parts.join(', ')}`;
}
