---
status: done
added: 2026-11-28
---

# Status chips: thorns and wound have no label

`src/game/hud/status-labels.test.ts` found that `StatusId.thorns` (16) and `StatusId.wound` (17) have no entry in
`STATUS_WORD` (src/game/hud/status-icons.ts), so no chip is shown for them, and `isHostile` (buffs.ts) and `HOSTILE_STATUS`
do not classify them either (wound is presumably hostile, thorns friendly). Labels were not invented in the test: pick the
words and classification, add them, then delete `KNOWN_UNLABELED` and its `it.fails` cases in the test.
Also: `isHostile` and `HOSTILE_STATUS` are two copies of one list; make them share one.
