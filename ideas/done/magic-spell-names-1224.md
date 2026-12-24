---
status: done
priority: high
added: 2026-12-23
sim: no
size: S
blocked-by: magic-live-switch-1224
---

# magic-spell-names-1224

Goal: with magic on, water's Element reads Freeze in the box, tip and announcer

Files: src/game/platform/cleanse-info.ts, src/game/platform/ability-text.ts, src/game/a11y/announcer.ts

Test: on and off wording; banned words absent

Acceptance: no Tidecall text with magic on

## Outcome

The words follow the match's runtime `withMagic` flag, not `MAGIC_ENABLED`, so it did not wait for magic-live-switch-1224. With magic on, water's Element reads Freeze in the box, tip, refusal line and announcer; the tip says it roots a nearby foe for 0.8 s. With magic off every string is unchanged. The announcer reads the flag from the world; the HUD has no flag view and infers it from the magic pool being above 0 (`magicSeen`).

Tests: `src/game/platform/ability-text.test.ts`, `src/game/hud/action-bar-view.test.ts`, `src/game/hud/slot-tip.test.ts`, `src/game/a11y/a11y.test.ts`, `src/game/scenes/arena-feeds.test.ts`, `src/game/scenes/swap-feedback.test.ts`, `tests/repo/freeze-root-copy.test.ts`. No real-game screenshot yet (magic-golive-proof-1224 takes the Freeze shot).
