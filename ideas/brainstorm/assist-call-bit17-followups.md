---
status: idea
added: 2026-12-16
priority: low
size: S
sim: no
---

# Assist call (S7) follow-ups: stale notes and HUD word

Left by assist-call-bit17 (S7 of mvc-variable-assist):

- `src/game/audio/arcade-cues.ts:100,102` still say "nothing emits it yet" for `assistCalled` and `assistEnded`; with yAssist on, `assistStep` (src/core/sim/systems/arcade/assist.ts) emits both now (assistEnded only as the stub `left` end). Reword.
- `src/core/data/arcade-assist.ts` header says "nothing in the sim imports this module ... no command bit or event is emitted"; arcade/assist.ts imports it and bit 17 exists. Reword (data file, no hash change).
- `SwapBlock.assisting` (128) has no HUD word in `src/game/hud/swap-notice.ts` / `action-bar.ts` (falls through to no notice). Add one in the HUD slice (S15) and a test.

acceptance: the three spots updated; a swap-notice test for `SwapBlock.assisting`.
