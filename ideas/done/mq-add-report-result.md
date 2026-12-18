---
status: done
added: 2026-12-17
priority: medium
---

# mq-add.sh prints the queue position and waits for or names the result

`mq-add.sh` is silent and async; the coordinator greps `mq-runner.log` for `mq: <branch> rc=N` and a stale requeue can run against an old branch head. Print the queue position and the exact result line to grep, and refuse (or warn on) a requeue when the branch head has not changed since its last non-zero rc.

**Acceptance:** `mq-add.sh <branch> "<subject>"` prints position plus the grep command; a requeue of an unchanged failed head prints a warning. Test in tests/repo.

Progress: 2026-12-17 tools/ci/mq-add-report.ts (pure position, grep line, same-head requeue warning; heads recorded in mq.heads) wired into the repo tools/ci/mq-add.sh; tests/repo/mq-add-report.test.ts. ~/claudetmp/mq-add.sh is unchanged; install step: cp tools/ci/mq-add.sh ~/claudetmp/mq-add.sh.

Result (2026-12-17): fixed on main by 88cb2cb46, pinned by tests/repo/mq-add-report.test.ts
