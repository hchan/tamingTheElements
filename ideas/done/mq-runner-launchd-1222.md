---
status: done
priority: high
class: bug
added: 2026-12-22
---

# mq-runner as a launchd agent with a single-instance lock

## Goal
The serial merge runner was a hand-started loop; the 22:31 Mac reboot killed it and 9 queued rows sat unprocessed for about 45 min. Run it as the LaunchAgent `dev.tte.mq-runner` (RunAtLoad, KeepAlive) and refuse a second copy.

## Plan
- tools/ci/mq-runner.sh (already in the repo as the launcher of mq-runner.ts) gets a mkdir lock with stale-pid detection.
- Plist template tools/ci/launchd/dev.tte.mq-runner.plist.tmpl, installed and checked by tools/ci/nightly-install.ts (also `--mq-runner-only`).
- Test: tests/repo/mq-runner-launchd.test.ts.

## Outcome
tools/ci/mq-runner.sh already existed as the launcher; it now holds a mkdir lock (`$TTE_MQ_DIR/mq-runner.lock`, stale-pid takeover, second copy exits 75). The `dev.tte.mq-runner` agent (template tools/ci/launchd/dev.tte.mq-runner.plist.tmpl, RunAtLoad and KeepAlive, log ~/claudetmp/mq-runner.log) is defined in tools/ci/nightly-install.ts and checked by `nightly:install --check`. Test: tests/repo/mq-runner-launchd.test.ts. The old hand-started ~/claudetmp/mq-runner.sh holds no lock: kill it before the agent starts.
