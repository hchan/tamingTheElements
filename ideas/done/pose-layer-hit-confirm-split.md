---
status: done
added: 2026-12-02
sim: no
size: S
blocked-by: split-pose-layer
---

# Split hitConfirmed bookkeeping out of pose-layer consume

## Problem

`src/game/views/pose-layer.ts` is still about 392 lines after the split-pose-layer branch (not merged yet), close to the size cap.

## Proposed fix

Move the `hitConfirmed` bookkeeping out of `consume` into its own module (for example `pose-layer-hit-confirm.ts`) with a small pure interface; `consume` calls it. Start only after split-pose-layer is merged.

## Test

Existing pose-layer tests stay green unchanged; the file-size guard passes with pose-layer.ts under 350 lines; add a unit test for the extracted hit-confirm helper.
