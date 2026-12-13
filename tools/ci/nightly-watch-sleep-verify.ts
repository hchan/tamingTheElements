/**
 * Verdict for the owner-run `pmset sleepnow` daytime check of the nightly watcher (idea nightly-watch-sleep-manual-check).
 *   tsx tools/ci/nightly-watch-sleep-verify.ts <nightly-watch.log> [--job-running]
 * Steps by hand: start a long cpu-lane job (`nightly:submit` or `gpu:submit`), `pmset sleepnow` for about 10 min, wake, run this.
 * With --job-running (the job has NOT finished) any "ended" or "collect-and-fix" line after "waiting for" is an early collect = FAIL.
 * A "gpu:wait exit 1" ending right after wake means gpu:wait did not retry a post-wake ssh failure: file a fix against tools/gpu-queue/jobs.ts.
 * Exit 0 = watcher resumed/still waiting, 1 = early collect, 2 = no watcher activity found / usage.
 */
import { readFileSync } from 'node:fs';

export interface SleepVerdict {
  ok: boolean;
  code: 0 | 1 | 2;
  message: string;
}

export function verifySleepLog(log: string, jobRunning: boolean): SleepVerdict {
  const lines = log.split('\n').filter((l) => l.includes('nightly:watch:'));
  let start = -1;
  lines.forEach((l, i) => {
    if (l.includes('waiting for')) start = i;
  });
  if (start < 0) return { ok: false, code: 2, message: 'no "nightly:watch: waiting for" line: the watcher never started' };
  const after = lines.slice(start + 1);
  const ended = after.find((l) => /\bended \(gpu:wait exit/.test(l) || l.includes('collect-and-fix exit'));
  if (!ended) return { ok: true, code: 0, message: 'watcher is still waiting (resumed, no early collect)' };
  if (!jobRunning) return { ok: true, code: 0, message: `watcher collected after the job ended: ${ended.trim()}` };
  const exit1 = /gpu:wait exit 1\)/.test(ended);
  return {
    ok: false,
    code: 1,
    message: `early collect while the job still runs: ${ended.trim()}${exit1 ? ' (gpu:wait exit 1 after wake: file a fix against tools/gpu-queue/jobs.ts)' : ''}`,
  };
}

if (process.argv[1]?.endsWith('nightly-watch-sleep-verify.ts')) {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const usage = 'usage: nightly-watch-sleep-verify.ts <nightly-watch.log> [--job-running]\n';
  const unknown = args.filter((a) => a.startsWith('--') && a !== '--job-running');
  const file = args.find((a) => !a.startsWith('--'));
  if (!file || unknown.length > 0) {
    if (unknown.length > 0) process.stderr.write(`unknown flag: ${unknown.join(' ')}\n`);
    process.stderr.write(usage);
    process.exit(2);
  }
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (e) {
    process.stderr.write(`cannot read ${file}: ${(e as NodeJS.ErrnoException).code ?? 'error'}\n`);
    process.exit(2);
  }
  const v = verifySleepLog(text, args.includes('--job-running'));
  process.stdout.write(`${v.ok ? 'PASS' : 'FAIL'}: ${v.message}\n`);
  process.exit(v.code);
}
