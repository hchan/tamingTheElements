/**
 * `.scratch/check-builder-result.json`: what `pnpm check:builder` leaves behind when it ends (even red), so the coordinator can read
 * the verdict after the builder agent has ended. Fields: head sha, exit code, the `gate ran on:` line, PC job id, finishedAt.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const CHECK_BUILDER_RESULT_FILE = join('.scratch', 'check-builder-result.json');
const GATE_RAN_RE = /^gate ran on: .*$/m;
const JOB_RE = /^gate: submitted (\S+) for /m;
const SUBMITS_RE = /^gate: submitted (\S+) for ([0-9a-f]{7,40}) /gm;
const RAN_JOB_RE = /\(job ([^,)]+),/;

export interface CheckBuilderResult {
  sha: string;
  exit: number;
  gateRanOn: string | null;
  jobId: string | null;
  /** Short sha of the commit given to the PC job named in `gateRanOn` (merge-queue-pc-pass.ts). */
  jobSha: string | null;
  finishedAt: string;
}

/** Pure: build the record from the captured stdout text. The last `gate ran on:` line wins (a busy retry prints twice). */
export function buildCheckBuilderResult(sha: string, exit: number, output: string, now: Date): CheckBuilderResult {
  const ran = output.match(new RegExp(GATE_RAN_RE.source, 'gm'));
  const gateRanOn = ran?.at(-1) ?? null;
  const ranJob = gateRanOn === null ? undefined : RAN_JOB_RE.exec(gateRanOn)?.[1];
  const jobSha = [...output.matchAll(SUBMITS_RE)].find((m) => m[1] === ranJob)?.[2] ?? null;
  return { sha, exit, gateRanOn, jobId: JOB_RE.exec(output)?.[1] ?? null, jobSha, finishedAt: now.toISOString() };
}

export function writeCheckBuilderResult(file: string, result: CheckBuilderResult): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
}

function headSha(): string {
  try { return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', timeout: 30_000 }).trim(); } catch { return 'unknown'; }
}

/** Run `main` while teeing stdout, then write the result file whatever happened (a throw counts as exit 1). Best effort write. */
export async function runWithResultFile(main: () => Promise<number>, file: string = CHECK_BUILDER_RESULT_FILE): Promise<number> {
  let captured = '';
  const orig = process.stdout.write.bind(process.stdout) as (...a: unknown[]) => boolean;
  process.stdout.write = ((chunk: unknown, ...rest: unknown[]) => { captured += typeof chunk === 'string' ? chunk : Buffer.from(chunk as Uint8Array).toString('utf8'); return orig(chunk, ...rest); }) as typeof process.stdout.write;
  let code = 1;
  try { code = await main(); } catch (e) { console.error(e); } finally {
    process.stdout.write = orig as typeof process.stdout.write;
    try { writeCheckBuilderResult(file, buildCheckBuilderResult(headSha(), code, captured, new Date())); } catch { /* an extra; never changes the exit code */ }
  }
  return code;
}
