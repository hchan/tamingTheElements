---
status: done
sim: no
size: S
added: 2026-12-08
---

# Unit tests for src/game/hud/input-history.ts

No test imports the input-history readout (padDigit, collapseHistory, formatHistory). Add a colocated `input-history.test.ts` covering numpad
mapping, left-facing mirroring, run-length collapse and text/arrow formatting. Tests only, no production edits.
