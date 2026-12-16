---
status: in-progress
added: 2026-12-15
priority: high
---
# Fix picker-bar 2v2 partner slot under the bar at 1280x720

Nightly e2e on d8d6dd8 failed tests/e2e/picker-bar.spec.ts:87 (partner slot bottom 626.95, bar top 594.33). Cause: a6246f90c (versus-caption-placement) stacked the Daily/Survival captions under their buttons in `.vsActionGroup`, so the bar grew from about 86 to 119 px. Fix: in the laptop-height media block of src/ui/styles/picker-compact.css the group is a row with a one-line caption.

Remaining: rerun tests/e2e/picker-bar.spec.ts on the PC after merge (274f8b66f).
