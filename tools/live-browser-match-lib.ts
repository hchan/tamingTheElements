// Pure helpers for tools/live-browser-match.ts (argument parsing, run summary, frame-rate report); no browser, no network, tested in tests/repo.
import { GRANT_FRAMES_PER_SEC } from './live-match-constants';
import { LIVE_BROWSER_DEFAULT_RUNS, LIVE_BROWSER_MAX_RUNS, LIVE_BROWSER_MIN_FPS } from './live-browser-match-constants';
import type { RateSummary } from './live-rate';

export interface BrowserArgs { readonly runs: number; readonly help: boolean }

export const USAGE = 'usage: pnpm online:live-browser [--runs N] [--help]  (N whole number 1..' + String(LIVE_BROWSER_MAX_RUNS) + '; --help/-h prints this and exits 0 without a build or a connection)';

/** `--runs N` (or `--runs=N`), a whole number in 1..LIVE_BROWSER_MAX_RUNS; anything else is a bad-config error string. `--help` / `-h` sets `help` (the caller must print usage and stop before any build or connection); any other argument is an `unknown option` error. */
export function parseArgs(argv: readonly string[]): BrowserArgs | string {
  let runs = LIVE_BROWSER_DEFAULT_RUNS;
  let help = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '';
    let v: string | undefined;
    if (a === '--runs') { v = argv[++i]; } else if (a.startsWith('--runs=')) { v = a.slice(7); } else if (a === '--help' || a === '-h') { help = true; continue; } else { return `unknown option ${a}`; }
    if (v === undefined || !/^\d+$/.test(v)) return '--runs needs a whole number';
    runs = Number(v);
    if (runs < 1 || runs > LIVE_BROWSER_MAX_RUNS) return `--runs must be 1..${String(LIVE_BROWSER_MAX_RUNS)}`;
  }
  return { runs, help };
}

export interface RunsSummary { readonly runs: number; readonly failures: number; readonly minS: number; readonly medianS: number; readonly maxS: number }

/** Wall seconds per run (one decimal); median of an even count is the mean of the middle two. */
export function summarizeRuns(secondsPerRun: readonly number[], failures: number): RunsSummary {
  const s = [...secondsPerRun].sort((x, y) => x - y);
  const r1 = (n: number): number => Math.round(n * 10) / 10;
  if (s.length === 0) return { runs: 0, failures, minS: 0, medianS: 0, maxS: 0 };
  const mid = s.length >> 1;
  const med = s.length % 2 === 1 ? (s[mid] ?? 0) : ((s[mid - 1] ?? 0) + (s[mid] ?? 0)) / 2;
  return { runs: s.length, failures, minS: r1(s[0] ?? 0), medianS: r1(med), maxS: r1(s[s.length - 1] ?? 0) };
}

export const summaryLine = (m: RunsSummary): string =>
  `== summary: ${String(m.runs)} runs, ${String(m.failures)} failures, seconds min ${String(m.minS)} / median ${String(m.medianS)} / max ${String(m.maxS)} (measurement)`;

/** Per-side and combined client-sent frame lines, plus a WARN line when the combined rate passes the grant. */
export function rateLines(a: RateSummary, b: RateSummary, total: RateSummary, grant: number = GRANT_FRAMES_PER_SEC): string[] {
  const side = (n: string, r: RateSummary): string => `  client ${n} sent ${String(r.total)} frames, ${String(r.meanPerSec)}/s mean, ${String(r.peakPerSec)}/s peak (measurement)`;
  const lines = [side('A', a), side('B', b), `  total sent ${String(total.total)} frames, ${String(total.meanPerSec)}/s mean, ${String(total.peakPerSec)}/s peak vs grant ${String(grant)}/s (measurement)`];
  if (total.meanPerSec > grant || total.peakPerSec > grant) {
    lines.push(`WARN: combined client-sent rate (mean ${String(total.meanPerSec)}/s, peak ${String(total.peakPerSec)}/s) exceeds the ${String(grant)}/s grant`);
  }
  return lines;
}

/** One animation frame of one character: raw sim x and drawn x (from `__TTE__.arena.drawnXs`). */
export type FrameSample = readonly [id: number, simX: number, drawnX: number];

/** Frame-to-frame jumps per character: the largest, and how many are over `overPx` (an estimate for a clear snap), raw against drawn. */
export function jumpStats(frames: readonly (readonly FrameSample[])[], overPx: number): { frames: number; rawMax: number; drawnMax: number; rawOver: number; drawnOver: number } {
  const last = new Map<number, [number, number]>();
  let rawMax = 0; let drawnMax = 0; let rawOver = 0; let drawnOver = 0;
  for (const f of frames) {
    for (const [id, simX, drawnX] of f) {
      if (Number.isNaN(drawnX)) continue;
      const prev = last.get(id);
      if (prev) {
        const r = Math.abs(simX - prev[0]); const d = Math.abs(drawnX - prev[1]);
        rawMax = Math.max(rawMax, r); drawnMax = Math.max(drawnMax, d);
        if (r > overPx) rawOver++;
        if (d > overPx) drawnOver++;
      }
      last.set(id, [simX, drawnX]);
    }
  }
  return { frames: frames.length, rawMax, drawnMax, rawOver, drawnOver };
}

/** One once-a-second look at a page: the session status and sim tick from `__TTE__.net()` (null when there is no online session yet). */
export type NetSample = { readonly status: string; readonly simTick: number } | null;

/**
 * One progress line per page per second: session status, the tick, and ticks stepped since the last sample, so a page that is slow to render
 * (few ticks stepped while frames arrive) reads differently from a relay that sends nothing (status waiting, zero ticks). Never contains an address.
 */
export function tickLine(name: string, now: NetSample, prev: NetSample, dtMs: number): string {
  if (now === null) return `${name} session: none (measurement)`;
  const stepped = prev === null ? now.simTick : now.simTick - prev.simTick;
  const perSec = dtMs > 0 ? Math.round((stepped * 1000) / dtMs) : 0;
  return `${name} session ${now.status}: tick ${String(now.simTick)}, stepped ${String(stepped)} in ${String(Math.round(dtMs))} ms (${String(perSec)}/s) (measurement)`;
}

/** Animation frames per second, one decimal; 0 when no time has passed. */
export const framesPerSec = (frames: number, ms: number): number => (ms > 0 ? Math.round((frames * 10000) / ms) / 10 : 0);

type EndKind = 'win' | 'lose' | 'draw' | 'unknown';

/** Classify an end line; anything that is not a real verdict (empty, "Waiting...", failure text) is unknown. */
const endKind = (line: string): EndKind => {
  if (line.includes('draw')) return 'draw';
  if (line.includes('You won')) return 'win';
  if (line.includes('opponent won')) return 'lose';
  return 'unknown';
};

/** The two end lines describe one outcome from both sides; an unknown line on either side is never mirrored. */
export function mirrored(x: string, y: string): boolean {
  const a = endKind(x);
  const b = endKind(y);
  if (a === 'unknown' || b === 'unknown') return false;
  if (a === 'draw') return b === 'draw';
  return a === 'win' ? b === 'lose' : b === 'win';
}

export interface FpsVerdict { readonly slow: boolean; readonly lines: string[]; readonly message: string }

/** fps per page, and whether either is under `minFps`: the sim runs at most 5 ticks per frame, so such a page cannot hold 50 ticks/s and the relay times it out. */
export function fpsVerdict(fpsA: number, fpsB: number, minFps: number = LIVE_BROWSER_MIN_FPS): FpsVerdict {
  const slow = fpsA < minFps || fpsB < minFps;
  return {
    slow,
    lines: [`  fps: A ${String(fpsA)}, B ${String(fpsB)} (measurement; verdict threshold ${String(minFps)}, estimate)`],
    message: slow ? 'rig too slow, not a transport failure' : '',
  };
}
