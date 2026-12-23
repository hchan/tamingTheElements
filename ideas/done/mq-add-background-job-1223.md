---
status: done
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# mq-add runs as its own detached job

The coordinator wraps every mq-add in a backgrounded shell and a log file. Give mq-add a --detach flag that writes ~/claudetmp/mqadd-<branch>.log and prints one line, so the result is a grep and not a hand-made wrapper. Test: tests/repo case for the flag's log path.

## Outcome

`tools/ci/mq-add.sh --detach <branch> ["<subject>"]` re-runs itself in the background, writes `$TTE_MQ_DIR/mqadd-<branch>.log` ("/" becomes "_") and prints one line naming the log. Test: tests/repo/mq-add-detach.test.ts.
