---
status: done
added: 2026-12-01
---
# e2e training panel button count

## Problem
`tests/e2e/training-panel.spec.ts` reported 5 expected buttons vs 7 received. The panel intentionally has six option rows (`trainingPanelRows`) plus the Record dummy clip button; commit 73245e9b7 already updated the count to 7, and the spec passed on main. The count-only assertion still gave no hint of which button changed.

## Proposed fix
Assert each button's `data-row` id and label (default panel state) next to the count, so the next panel change fails with a readable diff.

## Test
`corepack pnpm e2e -- tests/e2e/training-panel.spec.ts` (PC router): green before and after.
# Training panel e2e button count
The full run of 2026-11-30 saw `#trainingPanel button` count 7 against an expected 5. Cause: the app gained two buttons (Record dummy with clip rows d601ceb72, ghost row 360613d73), so the spec was stale, not the app. Main already updated the spec to 7 (73245e9b7) and the viewport to 1280x800 (cf24ec134); this WP re-ran the spec through the router on the current main to verify. The spec keeps the count plus the named `[data-row=...]` buttons used by the second test.
