/** Reader for the beats written by tools/ci/launchd/tte-run.sh: `<git common dir>/tte-gate/beats/<label>.json`. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Beat {
  label: string;
  startedAt: string;
  pid?: number;
  endedAt?: string;
  exit?: number;
}

export function beatsDir(cwd: string = process.cwd()): string {
  const override = process.env.TTE_BEATS_DIR;
  if (override) return override;
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8' }).trim();
  return join(common, 'tte-gate', 'beats');
}

/** Marker for a beat file that exists but cannot be read or parsed (distinct from a job that never ran). */
export const BEAT_CORRUPT = 'corrupt' as const;

/** The newest beat of a job; undefined when it never ran (no file); BEAT_CORRUPT when the file is unreadable or not valid JSON. */
export function readBeat(label: string, cwd?: string): Beat | typeof BEAT_CORRUPT | undefined {
  const file = join(beatsDir(cwd), `${label}.json`);
  if (!existsSync(file)) return undefined;
  try {
    const b: unknown = JSON.parse(readFileSync(file, 'utf8'));
    return b !== null && typeof b === 'object' && !Array.isArray(b) ? (b as Beat) : BEAT_CORRUPT;
  } catch {
    return BEAT_CORRUPT;
  }
}
