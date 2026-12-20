/**
 * Pure decisions for tools/ci/resubmit-gate.sh: classify a gate exit code and say whether to retry once.
 * `tsx tools/ci/resubmit-gate-decide.ts <rc> <logfile> [attempt]` prints `<kind> <retry|stop>`.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export type GateKind = 'ok' | 'pc-down' | 'cpu-timeout' | 'load-refusal' | 'test-fail' | 'other';
export const MAX_ATTEMPTS = 2;

/** rc 75 with the cpu-slot `wait timed out` line is a real timeout; rc 75 without it is a fast load refusal. */
export function classifyGate(rc: number, log: string): GateKind {
  if (rc === 0) return 'ok';
  if (rc === 94) return 'pc-down';
  if (rc === 75) return /wait timed out after \d+ s/.test(log) ? 'cpu-timeout' : 'load-refusal';
  if (rc === 1) return 'test-fail';
  return 'other';
}

/** Retry once (attempt 1 only) on pc-down, cpu-timeout and load-refusal. */
export function shouldRetry(kind: GateKind, attempt: number): boolean {
  return attempt < MAX_ATTEMPTS && (kind === 'pc-down' || kind === 'cpu-timeout' || kind === 'load-refusal');
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [rcArg, path, attemptArg] = process.argv.slice(2);
  if (rcArg === undefined || path === undefined) {
    process.stderr.write('usage: resubmit-gate-decide.ts <rc> <logfile> [attempt]\n');
    process.exit(2);
  }
  const kind = classifyGate(Number(rcArg), readFileSync(path, 'utf8'));
  process.stdout.write(`${kind} ${shouldRetry(kind, Number(attemptArg ?? '1')) ? 'retry' : 'stop'}\n`);
}
