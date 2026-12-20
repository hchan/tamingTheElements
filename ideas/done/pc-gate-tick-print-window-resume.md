---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# pc-gate tick: print when the nightly window ends

`pc-gate tick` now prints `pc-gate: skip (nightly window 22:30-07:00; resumes 07:00 MST in 22 min)` in the window.
Pure helper `nightlyWindowSkipReason` in tools/ci/pc-gate-logic.ts reuses `WINDOW_END_MIN`; when submits are skipped is unchanged.
Test: tests/repo/pc-gate-window-resume.test.ts.

Closed 2026-12-19: shipped in ef6aa188a
