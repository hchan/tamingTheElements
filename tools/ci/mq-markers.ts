/**
 * Post-merge conflict-marker check for the serial merge runner: CLAUDE.md requires
 * `git grep -nE '^(<<<<<<<|>>>>>>>) '` after every merge. The runner appends `markers=N` to its log line and
 * turns an otherwise clean rc into EXIT_MARKERS when N is not 0.
 */
import { spawnSync } from 'node:child_process';
import { EXIT_MARKERS } from './mq-rc';

/** Pseudo exit code: the merge succeeded but conflict markers are left in the tree. */
export { EXIT_MARKERS };
export const MARKER_GREP_ARGS = ['grep', '-nE', '^(<<<<<<<|>>>>>>>) '] as const;

export interface MarkerScan {
  count: number;
  /** First hit as `file:line`, or '' when none. */
  first: string;
}

/** Parses `git grep -n` stdout (`file:line:text` per hit). */
export function parseMarkerGrep(stdout: string): MarkerScan {
  const hits = stdout.split('\n').filter((l) => l.trim() !== '');
  const m = /^(.+?:\d+):/.exec(hits[0] ?? '');
  return { count: hits.length, first: m?.[1] ?? '' };
}

/** Log suffix: `markers=0` or `markers=N first=file:line`. */
export const markersSuffix = (s: MarkerScan): string => (s.count === 0 ? 'markers=0' : `markers=${String(s.count)} first=${s.first}`);

/** A clean rc becomes EXIT_MARKERS when markers exist; a non-zero rc is kept. */
export const rcWithMarkers = (rc: number, s: MarkerScan): number => (rc === 0 && s.count > 0 ? EXIT_MARKERS : rc);

export function scanMarkers(cwd?: string): MarkerScan {
  const r = spawnSync('git', [...MARKER_GREP_ARGS], { encoding: 'utf8', cwd });
  return parseMarkerGrep(r.status === 0 ? r.stdout : '');
}
