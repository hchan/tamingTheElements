/**
 * Disk floor for multi-agent launches (idea disk-full-flake-pool-df-check). Below LAUNCH_FLOOR_GB free the pool tick launches at most
 * one builder (or none) and states the measured free space once. Read by `pnpm pool:check --disk [--want N]`.
 */
import { execFileSync } from 'node:child_process';

/** Free GB under which a tick must not launch several agents at once. The only copy; tests import it. */
export const LAUNCH_FLOOR_GB = 20;
/** Free GB under which the Stop hook stops demanding launches (disk emergency: free space first). The only copy; the hook reads `emergency` from the verdict. */
export const EMERGENCY_FLOOR_GB = 2;
export const EXIT_DISK_LOW = 15;
/** Env override for the measured free GB (tests; keeps them independent of the host disk). */
export const FAKE_FREE_ENV = 'TTE_POOL_FAKE_FREE_GB';

export interface DiskVerdict { freeGb: number; floorGb: number; low: boolean; maxLaunch: number; emergency: boolean; line: string }

/** Pure: how many of `want` builders may launch at `freeGb` free (all above the floor, else one). */
export function diskVerdict(freeGb: number, want: number): DiskVerdict {
  const low = freeGb < LAUNCH_FLOOR_GB;
  const emergency = freeGb < EMERGENCY_FLOOR_GB;
  const maxLaunch = low ? Math.min(1, want) : want;
  const line = low
    ? `disk low: ${freeGb.toFixed(1)} GB free (floor ${String(LAUNCH_FLOOR_GB)} GB), launch at most ${String(maxLaunch)} of ${String(want)}`
    : `disk ok: ${freeGb.toFixed(1)} GB free (floor ${String(LAUNCH_FLOOR_GB)} GB)`;
  return { freeGb, floorGb: LAUNCH_FLOOR_GB, low, maxLaunch, emergency, line };
}

/** Parses `df -Pk <path>` output (second line, Available column) to GB; undefined when unparsable. */
export function parseDfGb(out: string): number | undefined {
  const kb = Number(out.split('\n')[1]?.trim().split(/\s+/)[3]);
  return Number.isFinite(kb) ? kb / 1048576 : undefined;
}

/** Measured free GB of `path`, honouring the env override. Throws when df is unusable. */
export function freeGb(path: string, env: NodeJS.ProcessEnv = process.env): number {
  const fake = env[FAKE_FREE_ENV];
  if (fake !== undefined && fake !== '' && Number.isFinite(Number(fake))) return Number(fake);
  const v = parseDfGb(execFileSync('df', ['-Pk', path], { encoding: 'utf8' }));
  if (v === undefined) throw new Error('cannot parse df output');
  return v;
}
