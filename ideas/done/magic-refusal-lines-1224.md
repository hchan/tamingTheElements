---
status: done
priority: medium
added: 2026-12-23
sim: no
size: S
blocked-by: magic-live-switch-1224
---

# magic-refusal-lines-1224

Goal: an Element or Heal press without enough orbs says how many it needs

Files: src/game/hud/swap-notice.ts, src/game/hud/bench-heal-notice.ts, their Arena caller

Test: both notices, short and affordable

Acceptance: magic-off text unchanged

## Outcome

With magic on, an Element press short of orbs says "<name> needs N orbs" (water reads Freeze) and a Heal chord says
"Heal needs 1 orb", after the reasons the sim checks first (cooldown, partner, full health). Costs come from
`MAGIC_SPELLS`, exported through `src/core/lazy-index.ts`. "Magic on" is the `magicSeen` latch the HUD already uses.
Text with magic off is unchanged.

Tests: src/game/hud/swap-notice.test.ts, src/game/hud/bench-heal-notice.test.ts,
src/game/scenes/swap-feedback.dom.test.ts. The real-game screenshot is owed by magic-golive-proof-1224.
