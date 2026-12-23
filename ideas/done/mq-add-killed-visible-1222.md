---
status: done
added: 2026-12-22
priority: medium
---
# mq-add.sh: make a killed run visible

tools/ci/mq-add.sh can take more than 110 s (merges main into the branch, runs guards). Wrapped in `timeout 110` it is killed and prints nothing, so the coordinator believes the row was queued.

- Print `mq-add: start <branch>` to stderr at the start.
- Trap TERM, INT, HUP: print `mq-add: KILLED <branch> before queueing (signal <name>); NOT queued` to stderr and append it to `$TTE_MQ_DIR/mq-runner.log`; exit 143.
- After the queue write the trap is cleared.
- Test: tests/repo/mq-add-killed-visible.test.ts.

## Outcome

Done. mq-add.sh prints `mq-add: start <branch>`, traps TERM/INT/HUP (KILLED line on stderr and in mq-runner.log, exit 143), clears the trap before the queue write. Slow steps run via background+wait so the trap fires promptly. Test: tests/repo/mq-add-killed-visible.test.ts (fails on old main).
