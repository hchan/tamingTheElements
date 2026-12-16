/**
 * Pure detector for the vitest teardown hang on the PC gate (idea pc-gate-vitest-teardown-hang-watchdog): every test file
 * passed, but vitest never prints its `Test Files` summary (or prints `Timeout terminating forks worker` and goes silent), so the
 * stage sits until the wall-clock cap. Log text and the seconds since the log last grew in, verdict out; no IO.
 */
import { stripAnsi } from './e2e-report';
import { TEARDOWN_HANG_EXIT, VITEST_TEARDOWN_HANG } from './e2e-result';

/** Seconds of log silence after the last reported test file before the stage is called hung. */
export const HANG_IDLE_SEC = 120;
/** Fewer reported files than this in the run is never a hang (a slow single file is not a teardown hang). */
export const HANG_MIN_FILES = 20;
/** Exit code job.sh gives a stage killed by the watchdog (distinct from 124, the cap). */
export const HANG_EXIT = TEARDOWN_HANG_EXIT;
export const HANG_REASON = VITEST_TEARDOWN_HANG;

export type HangVerdict = { hang: false } | { hang: true; reason: string; lastFile: string };

const FILE_LINE = /^\s*(?:✓|✔|❯|×|↓)\s+(?:\|[\w-]+\|\s+)?(\S+\.test\.\w+)/;
const SUMMARY = /^\s*Test Files\s+\d+/;
const TERMINATING = /\[vitest-pool\]: Timeout terminating forks worker/;

export function detectVitestHang(log: string, idleSec: number, opts: { idleSec?: number; minFiles?: number } = {}): HangVerdict {
  const need = opts.idleSec ?? HANG_IDLE_SEC;
  if (idleSec < need) return { hang: false };
  let files = 0;
  let lastFile = '';
  let open = false; // a file was reported after the last summary, or a terminate warning followed it
  for (const raw of log.split('\n')) {
    const line = stripAnsi(raw);
    if (SUMMARY.test(line)) {
      open = false;
      files = 0;
      lastFile = '';
      continue;
    }
    const m = FILE_LINE.exec(line);
    if (m) {
      files++;
      lastFile = m[1] as string;
      open = true;
    } else if (TERMINATING.test(line) && files > 0) open = true;
  }
  if (!open || files < (opts.minFiles ?? HANG_MIN_FILES)) return { hang: false };
  return { hang: true, reason: `${HANG_REASON}: last test file reported ${lastFile}, no output for ${String(idleSec)} s, no Test Files summary`, lastFile };
}
