---
status: done
added: 2026-12-12
priority: medium
---

# Wire the Grab tooltip line into slot tips

`describeWithGrab` (src/game/hud/grab-tip.ts) is built but has no production importer ([sf-throws](../done/sf-throws.md) says "not yet wired into action-bar-tips").

- **Files:** src/game/hud/action-bar-tips.ts, src/game/hud/kit-names.ts, src/game/hud/action-bar-tips.test.ts
- **Goal:** use `describeWithGrab` in the own-ability branch of `slotTip`; add a small `abilityDefOfSprite` in kit-names.ts (`abilityIdOfSprite` plus `ALL_ABILITIES`). Ouroth's Wyrm Coil tooltip ends with "Grab: beats Guard, throws the foe 160 px". No src/core change.
- **Test:** the `wyrmCoil` tip ends with the grab line; a non-grab sprite (e.g. `emberBite`) keeps the plain text.
- **Acceptance:** grab-tip.ts has a production importer; other slot tips unchanged; gate:fast green.
