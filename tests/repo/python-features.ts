import { spawnSync } from 'node:child_process';

// ctl.py's run-raw waits with os.waitid. Linux (the PC) has it; macOS's own /usr/bin/python3 (3.9) does not.
// The check is for the feature, not the version.
export const HAS_WAITID = spawnSync('python3', ['-c', 'import os, sys; sys.exit(0 if hasattr(os, "waitid") else 1)'], { timeout: 60_000 }).status === 0;

export const NO_WAITID = 'the python3 on PATH has no os.waitid, which ctl.py run-raw needs (a newer python3, such as Homebrew\'s, runs them)';
