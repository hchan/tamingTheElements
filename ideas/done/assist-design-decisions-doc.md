---
status: done
priority: high
added: 2026-12-15
sim: no
size: S
---

# assist-design-decisions-doc

Goal: Record the decided design: flag named `yAssist` (sorts last so no existing flag bit moves and the Arcade goldens stay identical), keyboard key is the first free of F, G, Q, T, C (4 is Tag 2), pad uses a right-stick flick (RB is Dash), the real blocker of mvc-training-mode-assists was delayed-hyper-core-export (done). Drop the golden re-record from the early slices.

Files: docs/FUN-DESIGN.md, ideas/brainstorm/mvc-variable-assist.md

Test: tests/repo passes

Acceptance: no assist text still says `withAssist` or "pad RB"
