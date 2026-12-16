---
status: done
added: 2026-12-15
priority: high
---
# Fix picker-bar 2v2 partner slot under the bar at 1280x720

Nightly e2e on d8d6dd8 failed tests/e2e/picker-bar.spec.ts:87 (partner slot bottom 626.95, bar top 594.33). Cause: a6246f90c (versus-caption-placement) stacked the Daily/Survival captions under their buttons in `.vsActionGroup`, so the bar grew from about 86 to 119 px. Fix: in the laptop-height media block of src/ui/styles/picker-compact.css the group is a row with a one-line caption.

Remaining: none (verified, see below).

Verified 2026-12-16: tests/e2e/picker-bar.spec.ts 13 passed on the PC (job raw-20261216-084533-short-888c96, HEAD 7bf9ee80e, sha 5da593f snapshot), exit 0.
