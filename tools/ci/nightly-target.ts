/** Pure choice of the sha the 23:00 nightly e2e tests (owner 2026-11-30): the newest PC-gate green when fresh, else main's tip. No IO, no clock. */

/** lastGreenSha older than this is not trusted as the night's target. */
export const LAST_GREEN_MAX_AGE_MS = 6 * 3_600_000;
/** nightly:submit refuses a last-green target more than this many commits behind main (it cannot prove main); `--allow-stale` overrides. */
export const MAX_TARGET_BEHIND_COMMITS = 30;
/** `TTE_NIGHTLY_TARGET=tip` restores the old behaviour: tip of main, Mac precheck, no unchanged-night skip. */
export const TARGET_ENV = 'TTE_NIGHTLY_TARGET';

export interface TargetInput {
  tip: string;
  /** PC-gate `lastGreenSha`, or null/undefined when none. */
  lastGreen?: string | null;
  /** Age of that green in ms (time the gate passed it), when known. */
  lastGreenAgeMs?: number;
  /** Commits in lastGreen..main, when known (reporting only: main moves ~70 merges/h, so distance is not a limit). */
  commitsBehind?: number;
  /** Is lastGreen an ancestor of main? */
  isAncestor?: boolean;
  /** Tier of that previous run (absent = full) and the tier being submitted now (absent = full). A skip needs the same tier, or a previous full run. */
  prevNightTier?: string;
  tier?: string;
  /** Sha the previous night's finished full e2e tested (pass or red), when known. */
  prevNightSha?: string;
  /** Sha the PC gate is currently red at (pc-gate-status.json state 'red'), when it is. A red gate lifts the age limit on lastGreen (owner-delegated 2026-12-01: tip + Mac precheck failed two nights running and nothing ran). */
  gateRedSha?: string;
  /** 'tip' = opt-out (see TARGET_ENV). */
  mode?: string;
}

export interface Target {
  sha: string;
  source: 'last-green' | 'tip';
  /** Run the Mac gate:commit precheck before submitting (false for a sha the PC gate already passed). */
  precheck: boolean;
  /** Submit nothing: the previous night already tested this sha. */
  skip: boolean;
  reason: string;
}

export function chooseTarget(i: TargetInput): Target {
  if (i.mode === 'tip') return { sha: i.tip, source: 'tip', precheck: true, skip: false, reason: `${TARGET_ENV}=tip` };
  const g = i.lastGreen;
  let sha = i.tip;
  let source: Target['source'] = 'tip';
  let reason: string;
  if (!g) reason = 'no PC-gate green sha';
  else if (i.isAncestor !== true) reason = 'lastGreen is not an ancestor of main';
  else if (i.gateRedSha && i.lastGreenAgeMs !== undefined) {
    sha = g;
    source = 'last-green';
    reason = `last PC green ${g.slice(0, 7)} (age ${(i.lastGreenAgeMs / 3_600_000).toFixed(1)} h) because gate red at ${i.gateRedSha.slice(0, 7)}`;
  } else if (i.lastGreenAgeMs === undefined || i.lastGreenAgeMs > LAST_GREEN_MAX_AGE_MS) reason = 'lastGreen is stale or its age is unknown';
  else {
    sha = g;
    source = 'last-green';
    reason = `newest PC-gate green, fresh (${i.commitsBehind ?? '?'} behind)`;
  }
  if (source === 'tip' && i.gateRedSha) reason += ` (gate red at ${i.gateRedSha.slice(0, 7)}, no usable PC green on main: tip with precheck)`;
  const prevTier = i.prevNightTier ?? 'full';
  const skip = i.prevNightSha !== undefined && i.prevNightSha === sha && (prevTier === 'full' || prevTier === (i.tier ?? 'full'));
  return { sha, source, precheck: source === 'tip', skip, reason };
}

/**
 * A last-green target more than MAX_TARGET_BEHIND_COMMITS behind main (undefined: usable). Inside the nightly window the PC gate is frozen
 * (22:30-07:00), so no fresher green can appear: fall back to the tip; outside it, skip (the caller records a not-run status).
 */
export function staleTarget(t: Target, behind: number | undefined, inWindow: boolean): { action: 'fallback' | 'skip'; line: string; reason: string } | undefined {
  if (t.source !== 'last-green' || behind === undefined || behind <= MAX_TARGET_BEHIND_COMMITS) return undefined;
  const sha7 = t.sha.slice(0, 7);
  return { action: inWindow ? 'fallback' : 'skip', line: `${inWindow ? 'last green' : 'target'} ${sha7} is ${String(behind)} behind main`, reason: `stale target ${sha7} ${String(behind)} behind main` };
}
