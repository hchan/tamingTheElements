// Pure red detector (idea detect-logic). A snapshot in, RED alarm keys out.
// No clock, no I/O: `now` is an input. Any verdict that is missing, skipped,
// not-run, cancelled or 124 counts as "no verdict", and no verdict is red.
import config from './detect.json';
import { DAY_MS, MIN_MS } from './time-units';

export type Span = readonly [string, string];
export interface Beat { at: string; exit: number }
export interface GateEvent { sha: string; at: string; verdict: string | number | null }
export interface Snapshot {
  now: { iso: string; tzOffsetMin: number };
  loaded?: string[] | null;
  beats?: Record<string, Beat | null> | null;
  awake?: Span[] | null;
  gates?: GateEvent[] | null;
  commits?: { sha: string; at: string }[] | null;
  nightly?: { state: string; at: string } | null;
  origin?: { sha: string; at: string } | null;
  localAhead?: number | null;
  /** null = no fix-loop status exists (a valid value); undefined = unreadable. */
  fixloop?: { at: string } | null;
}
export interface DetectConfig {
  jobs: Record<string, number>;
  staleFactor: number;
  gateAwakeMinutes: number;
  daytimeFrom: string;
  daytimeTo: string;
  nightlyBy: string;
  pushStaleHours: number;
  fixloopBy: string;
}

const MIN = MIN_MS;
const DAY = DAY_MS;
const VERDICTS = new Set(['pass', 'red']);

const ms = (iso: string): number => Date.parse(iso);
const hm = (s: string): number => {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/** Milliseconds of [from, to] that fall inside the awake spans. */
export function awakeMs(from: number, to: number, awake: readonly Span[]): number {
  let total = 0;
  for (const [a, b] of awake) {
    const lo = Math.max(from, ms(a));
    const hi = Math.min(to, ms(b));
    if (hi > lo) total += hi - lo;
  }
  return total;
}

function localParts(t: number, tz: number): { date: string; minutes: number } {
  const d = new Date(t + tz * MIN);
  const p = (n: number): string => String(n).padStart(2, '0');
  return {
    date: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`,
    minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
  };
}

/** Instant of local `hh:mm` on the local day containing `t`, shifted by `days`. */
function localAt(t: number, tz: number, hhmm: string, days = 0): number {
  return t - localParts(t, tz).minutes * MIN + hm(hhmm) * MIN + days * DAY;
}

export function detect(snap: Snapshot, cfg: DetectConfig = config as DetectConfig): string[] {
  const missing: string[] = [];
  const now = ms(snap.now?.iso ?? '');
  const tz = snap.now?.tzOffsetMin;
  if (Number.isNaN(now) || typeof tz !== 'number') return ['input-missing:now'];
  const awake = Array.isArray(snap.awake) ? snap.awake : null;
  if (!awake) missing.push('input-missing:awake');
  const awakeAge = (at: string): number => (awake ? awakeMs(ms(at), now, awake) : Infinity);

  const red: string[][] = [[], [], [], [], [], [], []]; // priority 1..7

  // 1-3: launchd jobs
  if (!Array.isArray(snap.loaded)) missing.push('input-missing:loaded');
  if (!snap.beats) missing.push('input-missing:beats');
  for (const [label, interval] of Object.entries(cfg.jobs)) {
    if (Array.isArray(snap.loaded) && !snap.loaded.includes(label)) { red[0]!.push(`job-not-loaded:${label}`); continue; }
    if (!snap.beats || !awake) continue;
    const beat = snap.beats[label];
    if (!beat || Number.isNaN(ms(beat.at)) || awakeAge(beat.at) > cfg.staleFactor * interval * 1000) red[1]!.push(`job-stale:${label}`);
    if (beat && beat.exit !== 0) red[2]!.push(`job-failed:${label}`);
  }

  const lnow = localParts(now, tz);
  const nightOver = lnow.minutes < hm(cfg.daytimeTo); // from 22:30 a new night has begun: no night checks
  const nightStart = nightOver ? localAt(now, tz, cfg.daytimeTo, -1) : now;
  const nightDate = localParts(nightStart, tz).date;

  // 4: gates (skip, not-run, cancel, 124 and missing are all "no verdict")
  if (!snap.commits) missing.push('input-missing:commits');
  if (!snap.gates) missing.push('input-missing:gates');
  if (snap.commits && snap.gates && awake) {
    for (const c of snap.commits) {
      const at = ms(c.at);
      const lc = localParts(at, tz).minutes;
      if (lc < hm(cfg.daytimeFrom) || lc >= hm(cfg.daytimeTo)) continue;
      const ok = snap.gates.some((g) => g.sha === c.sha && VERDICTS.has(String(g.verdict)) && ms(g.at) >= at);
      if (!ok && awakeMs(at, now, awake) > cfg.gateAwakeMinutes * MIN) red[3]!.push(`gate-no-verdict:${c.sha}`);
    }
  }

  // 5: nightly verdict by 07:00 local
  if (snap.nightly === undefined) missing.push('input-missing:nightly');
  else if (nightOver && lnow.minutes >= hm(cfg.nightlyBy)) {
    const n = snap.nightly;
    if (!n || !VERDICTS.has(n.state) || ms(n.at) < nightStart) red[4]!.push(`nightly-no-verdict:${nightDate}`);
  }

  // 6: push stale
  if (!snap.origin) missing.push('input-missing:origin');
  if (typeof snap.localAhead !== 'number') missing.push('input-missing:localAhead');
  const ahead = typeof snap.localAhead === 'number' ? snap.localAhead : 0;
  if (snap.origin && ahead > 0 && now - ms(snap.origin.at) > cfg.pushStaleHours * 60 * MIN) red[5]!.push('push-stale');

  // 7: fix loop missing after an unpushed night
  if (snap.fixloop === undefined) missing.push('input-missing:fixloop');
  else if (snap.origin && nightOver && lnow.minutes >= hm(cfg.fixloopBy)) {
    const unpushed = ahead > 0 && ms(snap.origin.at) < nightStart;
    if (unpushed && (!snap.fixloop || ms(snap.fixloop.at) < nightStart)) red[6]!.push(`fixloop-missing:${nightDate}`);
  }

  return [...red.flat(), ...missing];
}
