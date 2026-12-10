---
status: done
sim: no
size: S
added: 2026-12-08
---

# Compute the round-result fade-in once

`src/game/hud/round-result-view.ts` draw() computes `(tick - from + 1) / FADE_IN_TICKS` twice (alpha and slide). Compute `fadeIn` once; behaviour identical.
