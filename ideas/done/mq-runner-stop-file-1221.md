---
status: done
added: 2026-12-21
size: S
priority: medium
class: process
---

# Merge runner graceful stop file (2026-12-21)

Restarting `tools/ci/mq-runner.ts` needed SIGKILL (SIGTERM is ignored in spawnSync of `pnpm merge:queue`), which orphaned the in-flight merge and lost its `mq: <branch> rc=N` line and row drop.

## Outcome

The runner checks `<mqDir()>/mq-runner.stop` at the top of each pass (never mid-merge), deletes it, logs `mq: runner stopped by stop file` and exits 0. `sh tools/ci/mq-runner-stop.sh` touches it and prints the restart command. Pure check `stopRequested` in `tools/ci/mq-runner-pure.ts`; test `tests/repo/mq-runner-stop-file.test.ts`.
