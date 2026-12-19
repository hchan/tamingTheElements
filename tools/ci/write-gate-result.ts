/** CLI for sh wrappers (resubmit-gate.sh): `write-gate-result.ts <worktree-dir> <exit> <startedMs>` writes `.scratch/gate-result.json` through writeGateResult (one format, tools/ci/gate-result.ts). */
import { writeGateResult } from './gate-result';

const USAGE = 'write-gate-result.ts <worktree-dir> <exit> <startedMs>';
const args = process.argv.slice(2);
const [dir, exit, started] = args;
if (args.length !== 3 || dir === undefined || !/^\d+$/.test(exit ?? '') || !/^\d+$/.test(started ?? '')) {
  console.error(`usage: ${USAGE}`);
  process.exit(2);
}
writeGateResult(dir, 'resubmit', Number(exit), Number(started));
