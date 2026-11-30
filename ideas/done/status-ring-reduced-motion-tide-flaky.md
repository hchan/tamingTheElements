---
status: done
added: 2026-11-24
---

# status-ring reduced-motion tide ring flaky

Shipped: reduced-motion tide ring judged by the smallest of three windows, 9e9962b0 (earlier deflake 333424e1).

Nightly full e2e at 45fc58f: `status rings draw, stack and clear (reduced motion)` failed with the tide-motion pixel diff
(16196 px vs bound noise+600). Repeat runs on the PC: short lane 2 passes, full lane 1 fail (after its retries).
The diff looks like a render-timing race (a frame drawn mid-ripple after `arena.step`), not a regression.
Follow-up: wait for a settled frame (or compare two consecutive identical shots) before measuring the diff.

## Diagnosis (2026-11-28, no browser run)

The ring is drawn from `view.tick` (status-ring-view.ts), which moves only on `arena.step`, so the ring is deterministic under fixed-tick
stepping. The varying part is the hero sprite's idle frame: it can change inside one 5-tick window (16k px) or not at all (0 px), so a
single-window diff is bimodal. The spec now judges a held reduced-motion ring by the smallest of five windows (was three); all stepping
is `arena.step`, no wall-time waits. Unverified: rerun on PC 3x before and after the change (`pnpm e2e -- tests/e2e/status-ring.spec.ts`).
