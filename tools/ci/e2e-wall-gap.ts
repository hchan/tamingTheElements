/**
 * Pure: the wall gap of an e2e run (wall time against summed attempt time) from per-attempt start and duration.
 * No fs, no Playwright types. `e2e-reporter.ts` collects the attempts; `renderWallGap` feeds report.md.
 */
export interface Attempt {
  readonly file: string;
  /** Epoch ms of the attempt start. */
  readonly startMs: number;
  readonly durationMs: number;
  readonly retry: number;
  readonly status: string;
}

export interface WallGap {
  readonly wallS: number;
  readonly sumS: number;
  readonly slots: number;
  /** Summed attempt time over wall x slots, in percent. */
  readonly utilisationPct: number;
  /** busyS[k] = seconds with exactly k slots busy (index 0 = idle). */
  readonly busyS: readonly number[];
  /** Seconds at the end of the run with one slot busy and no other. */
  readonly tailAloneS: number;
  readonly tailFile: string;
  readonly retryAttempts: number;
  readonly retryS: number;
  readonly timedOut: number;
}

const r1 = (ms: number): number => Math.round(ms / 100) / 10;

/** `wallMs` overrides max(end) - min(start) (Playwright's stats.duration includes setup). `slots` defaults to the peak overlap. */
export function wallGap(attempts: readonly Attempt[], opts: { readonly slots?: number; readonly wallMs?: number } = {}): WallGap {
  const ev: { t: number; d: number }[] = [];
  for (const a of attempts) {
    ev.push({ t: a.startMs, d: 1 }, { t: a.startMs + a.durationMs, d: -1 });
  }
  ev.sort((x, y) => x.t - y.t || x.d - y.d);
  const t0 = ev.length ? (ev[0]?.t ?? 0) : 0;
  const t1 = ev.length ? (ev[ev.length - 1]?.t ?? 0) : 0;
  let peak = 0;
  let cur = 0;
  for (const e of ev) {
    cur += e.d;
    peak = Math.max(peak, cur);
  }
  const slots = opts.slots ?? peak;
  const busyMs: number[] = Array.from({ length: Math.max(slots, peak) + 1 }, () => 0);
  cur = 0;
  let lastT = t0;
  let aloneSince = -1;
  for (const e of ev) {
    if (e.t > lastT) busyMs[cur] = (busyMs[cur] ?? 0) + (e.t - lastT);
    lastT = e.t;
    cur += e.d;
    if (cur === 1) aloneSince = e.t;
    else if (cur > 1) aloneSince = -1;
  }
  // The tail: the last stretch with exactly one attempt running up to the end of the run.
  const tailAloneMs = aloneSince >= 0 ? t1 - aloneSince : 0;
  let tailFile = '';
  if (tailAloneMs > 0) tailFile = [...attempts].sort((a, b) => b.startMs + b.durationMs - (a.startMs + a.durationMs))[0]?.file ?? '';
  const sumMs = attempts.reduce((s, a) => s + a.durationMs, 0);
  const wallMs = opts.wallMs ?? t1 - t0;
  const retries = attempts.filter((a) => a.retry > 0);
  return {
    wallS: r1(wallMs),
    sumS: r1(sumMs),
    slots,
    utilisationPct: wallMs > 0 && slots > 0 ? Math.round((sumMs / (wallMs * slots)) * 100) : 0,
    busyS: busyMs.map(r1),
    tailAloneS: r1(tailAloneMs),
    tailFile,
    retryAttempts: retries.length,
    retryS: r1(retries.reduce((s, a) => s + a.durationMs, 0)),
    timedOut: attempts.filter((a) => a.status === 'timedOut').length,
  };
}

interface JsonResult { startTime?: string; duration?: number; retry?: number; status?: string }
interface JsonSpec { file?: string; tests?: { results?: JsonResult[] }[] }
interface JsonSuite { file?: string; suites?: JsonSuite[]; specs?: JsonSpec[] }

/** Attempts of a Playwright JSON report (`results.json`). */
export function attemptsFromJson(report: { suites?: JsonSuite[] }): Attempt[] {
  const out: Attempt[] = [];
  const walk = (s: JsonSuite): void => {
    for (const spec of s.specs ?? []) {
      for (const t of spec.tests ?? []) {
        for (const r of t.results ?? []) {
          const startMs = Date.parse(r.startTime ?? '');
          if (Number.isNaN(startMs)) continue;
          out.push({ file: spec.file ?? s.file ?? '', startMs, durationMs: r.duration ?? 0, retry: r.retry ?? 0, status: r.status ?? '' });
        }
      }
    }
    for (const c of s.suites ?? []) walk(c);
  };
  for (const s of report.suites ?? []) walk(s);
  return out;
}

/** Markdown lines of the "Wall gap" section. */
export function renderWallGap(g: WallGap): string[] {
  const out = ['## Wall gap', ''];
  out.push(`- wall: ${String(g.wallS)} s, summed attempt time: ${String(g.sumS)} s, ${String(g.slots)} slots, ${String(g.utilisationPct)}% utilised`);
  out.push(`- seconds with N slots busy: ${g.busyS.map((s, k) => ({ s, k })).filter((x) => x.k >= 1).reverse().map((x) => `${String(x.k)}: ${String(x.s)}`).join(', ')}`);
  out.push(`- alone at the tail: ${String(g.tailAloneS)} s${g.tailFile ? ` (${g.tailFile})` : ''}`);
  out.push(`- retry attempts: ${String(g.retryAttempts)} (${String(g.retryS)} s), timedOut attempts: ${String(g.timedOut)}`, '');
  return out;
}
