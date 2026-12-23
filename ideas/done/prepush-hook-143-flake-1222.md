---
status: done
priority: high
added: 2026-12-22
class: bug
---

# Pre-push hook test exit 143 flake

PC gate unit job raw-20261223-051526-unit-810de8: "blocks when gate:commit fails" got exit 143 instead of 2 after a 230 s spawn timeout.

## Outcome

Cause: the hook stopped its budget watchdog with a process-group kill and then waited on it; when the group kill missed, `wait` blocked for the whole budget, the harness TERM hit the hook trap and it exited 143. Fix: the watchdog owns its sleep and ends on a plain TERM to its pid; group kills fall back to the pid. Test: tests/repo/pre-push-hook.test.ts "does not depend on process-group kills" (fails on the old hook).
