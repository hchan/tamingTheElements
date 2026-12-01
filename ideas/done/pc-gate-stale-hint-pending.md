---
status: done
sim: no
size: S
added: 2026-12-01
---

# pc:gate stale hint for a pending job

`pc:gate status` told the user "start fresh: pnpm pc:gate submit --force" for a pending job whose sha is not main, but force does nothing
while a job is pending. Now a pending stale status says the tick replaces or collects it automatically; `submit --force` is shown only for
red, not-run and unreachable. Test: tests/repo/pc-gate-stale.test.ts.
