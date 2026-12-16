---
status: done
added: 2026-12-15
sim: no
priority: high
---
# gate-pc-exit-125-not-red

Exit 125 (vitest teardown hang) is not-run in exit-result.ts but `NOT_RUN_RCS` was [93, 94, 97], so `runOnPc` (gate:fast --pc) and `check:pc` reported a red when every test passed. `NOT_RUN_RCS` now includes `TEARDOWN_HANG_EXIT` (single definition in e2e-result.ts); pc-gate `finish()` is unchanged. Docs list 125 among the not-run exits. Tests: tests/repo/gate-pc.test.ts, check-pc.test.ts.
