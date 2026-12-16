---
status: done
priority: high
added: 2026-12-15
---

# Red: picker-bar 2v2 partner slot visible at 1280x720

Nightly full e2e (sha d2d4b1c) failed tests/e2e/picker-bar.spec.ts:87 (expected <= 594.328, got 626.953).

## Findings

The fix (274f8b66f, e2e-red-picker-bar-2v2-partner) merged after d2d4b1c (`git merge-base --is-ancestor 274f8b66f d2d4b1c` is false), so the nightly
predates it. Rerun on main 05b20c809 through the PC router: see run lines below.

Rerun on main HEAD 05b20c809, all 13 picker-bar specs green, including :87 (partner slot visible above the bar at scroll 0):

e2e ran on: PC (queue job raw-20261216-012848-short-85b177, short lane, sha f148449 = snapshot of HEAD 05b20c8, 2026-12-15T17:40-08:00) -> exit 0

Verdict: already fixed by 274f8b66f; no source change. Proof only.
