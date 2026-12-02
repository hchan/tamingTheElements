/** Reader for the beats written by tools/ci/launchd/tte-run.sh: `<git common dir>/tte-gate/beats/<label>.json`. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface Beat {
  label: string;
  startedAt: string;
  pid?: number;
  endedAt?: string;
  exit?: number;
}

export function beatsDir(cwd: string = process.cwd()): string {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8' }).trim();
  return join(common, 'tte-gate', 'beats');
}

/** The newest beat of a job, or undefined when it never ran or the file is unreadable. */
export function readBeat(label: string, cwd?: string): Beat | undefined {
  try {
    return JSON.parse(readFileSync(join(beatsDir(cwd), `${label}.json`), 'utf8')) as Beat;
  } catch {
    return undefined;
  }
}
