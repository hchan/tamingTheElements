---
status: in-progress
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Dom sleep guard (and disk-guard note)

Part 1 (disk-guard-exit-status-honest "Not done" note) is skipped: disk-guard-stall-kills-tree is not on main yet.

Part 2: tests/repo/dom-no-real-sleeps.test.ts fails on `setTimeout(r, N)` with N below 100 in src/**/*.dom.test.ts, with a removable allowlist (stale entries fail).
