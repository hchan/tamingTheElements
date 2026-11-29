---
status: brainstorm
added: 2026-11-29
---

# Unit-test hud-status-chips buff chips

sim: no | size: small | blocked-by: none

New src/game/hud/hud-status-chips.test.ts for the buff chip logic in src/game/hud/hud-status-chips.ts (vi.mock('phaser'), mock ./hud-ctx). Mutation: drop a buff kind or swap a colour. Plan: ~/claudetmp/plans/s-slices-6.md. New test file only, no source change. Do not overlap merge-hud-fx-splits.
