import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { HAS_WAITID, NO_WAITID } from './python-features';

const hasPython = spawnSync('python3', ['--version'], { timeout: 60_000 }).status === 0;
if (hasPython && !HAS_WAITID) console.warn(`SKIPPED inside the ctl.py suite: the run-raw tests, because ${NO_WAITID}.`);

// 118 tests, each spawning fake pueue/nvidia-smi subprocesses: about 5 s on the PC, 32 s on the Mac, 242 s once under heavy load.
// The limits are hang guards only; they assert nothing. PC gate fe0992 (2026-12-19) hung here past its 1500 s job limit with the old
// 900 s guard. Now Python itself dumps every thread's stack and exits at DUMP_AFTER_S (faulthandler.dump_traceback_later), so a
// hang is a red naming the stuck line; the spawn and vitest limits only back that up.
const DUMP_AFTER_S = 280;
const SPAWN_TIMEOUT_MS = 300_000;
const TEST_TIMEOUT_MS = 330_000;
const RUNNER = [
  'import faulthandler, runpy, sys',
  `faulthandler.dump_traceback_later(${String(DUMP_AFTER_S)}, exit=True)`,
  "sys.argv = ['unittest', 'discover', '-s', 'tools/gpu-queue']",
  "runpy.run_module('unittest', run_name='__main__')",
].join('\n');

// The job-server controller is Python (it runs inside WSL on the PC); its unittest suite uses fake pueue/nvidia-smi.
describe.skipIf(!hasPython)('tools/gpu-queue ctl.py unittest suite', () => {
  // The skip must never hide the run-raw tests where ctl.py really runs.
  it.runIf(process.platform === 'linux')('has os.waitid on Linux, so nothing is skipped on the PC', () => {
    expect(HAS_WAITID).toBe(true);
  });

  it('passes', () => {
    const r = spawnSync('python3', ['-W', 'error::ResourceWarning', '-c', RUNNER], { encoding: 'utf8', timeout: SPAWN_TIMEOUT_MS });
    expect(r.status, r.stderr).toBe(0);
  }, TEST_TIMEOUT_MS);
});
