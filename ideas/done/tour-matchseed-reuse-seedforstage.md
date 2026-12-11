---
status: done
sim: no
size: S
added: 2026-12-08
---

# matchSeed reuses seedForStage

`matchSeed` in src/game/app/tour-match.ts copies the 4096-try stage scan of `seedForStage`. Replace the body with `seedForStage(base, stage.terrain)`; seeds stay bit-for-bit identical (same undefined-kind handling, base already `>>> 0`).
