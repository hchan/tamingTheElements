---
status: idea
added: 2026-11-29
---

# Wraith shimmer: owed real-game Echo screenshot

Slice 1 (wraith-shimmer-view) landed `src/game/views/shimmer.ts`, wired in `character-view.ts`, plus the e2e `tests/e2e/status-fx.spec.ts` "a veiled Echo shimmers" which saves `echo-veiled-a`, `echo-veiled-b` and `echo-unveiled` under SHOT_DIR. The only run (`pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"`) was routed as a full lane to the PC and died with exit 93 (job lost, memory pressure), so no screenshot exists. Run that spec when the PC is free, view the three shots (alpha should differ between a and b; unveiled opaque), and record the result here. Also check the reduce-motion path stays at 0.5.
