---
status: done
added: 2026-11-29
---

# Talon rake reads cyan instead of bone

sim: no | size: small | blocked-by: none

Split from the done idea [procedural-fx-hurl-rock-hoof-crash-visibility](../in-progress/procedural-fx-hurl-rock-hoof-crash-visibility.md). The Talon rake shot reads cyan, not `RAKE_CORE_COLOR` (bone 0xe6d9b8); probably the melee box sprite or a hit spark is layered over the slashes (`src/game/fx/ability-motion-view.ts` drawMelee). Acceptance: a real-game screenshot with a visibly bone-coloured rake, plus a shot after the effect clears. Use the per-tick spec pattern of `tests/e2e/fx-hurl-hoof-visibility.spec.ts`.

Done 2026-11-29: rake colour merged as 52eb4a706.
