---
status: done
added: 2026-12-13
priority: medium
---

# Local two-player: Player 1 fallback keys could duplicate a kept key

`playerOneForLocalTwo` fell back to the default keys for an action Player 2 emptied without checking the keys other Player 1 actions
kept, so one key could drive two actions (slot1 `KeyE`, dash fell back to `KeyE`). Fallbacks now exclude every code already kept or
assigned. Test in `src/game/input/local-two.test.ts`.
