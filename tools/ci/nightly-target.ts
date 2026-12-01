/** Pure choice of the sha the 23:00 nightly e2e tests (owner 2026-11-30): the newest PC-gate green when fresh, else main's tip. No IO, no clock. */

/** lastGreenSha older than this is not trusted as the night's target. */
export const LAST_GREEN_MAX_AGE_MS = 24 * 3_600_000;
/** lastGreenSha further behind main than this (commits) is not trusted. */
export const LAST_GREEN_MAX_BEHIND = 60;
/** `TTE_NIGHTLY_TARGET=tip` restores the old behaviour: tip of main, Mac precheck, no unchanged-night skip. */
export const TARGET_ENV = 'TTE_NIGHTLY_TARGET';

export interface TargetInput {
  tip: string;
  /** PC-gate `lastGreenSha`, or null/undefined when none. */
  lastGreen?: string | null;
  /** Age of that green in ms (time the gate passed it), when known. */
  lastGreenAgeMs?: number;
  /** Commits in lastGreen..main, when known. */
  commitsBehind?: number;
  /** Is lastGreen an ancestor of main? */
  isAncestor?: boolean;
  /** Sha the previous night's finished full e2e tested (pass or red), when known. */
  prevNightSha?: string;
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
  else if (i.lastGreenAgeMs === undefined || i.lastGreenAgeMs > LAST_GREEN_MAX_AGE_MS) reason = 'lastGreen is stale or its age is unknown';
  else if (i.commitsBehind === undefined || i.commitsBehind > LAST_GREEN_MAX_BEHIND) reason = 'lastGreen is too far behind main';
  else {
    sha = g;
    source = 'last-green';
    reason = 'newest PC-gate green, fresh';
  }
  const skip = i.prevNightSha !== undefined && i.prevNightSha === sha;
  return { sha, source, precheck: source === 'tip', skip, reason };
}
