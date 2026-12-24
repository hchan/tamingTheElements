---
status: in-progress
added: 2026-12-24
priority: medium
class: visual
sim: no
size: S
---

# orbs-readability-and-stale-text-1224

Goal: keep the magic orbs and the floating damage numbers readable together (dark `withMagic`), fix "a earth patch" / "a air patch"
in the spoken line, and correct out-of-date text in a few documents.

Files: src/game/hud/orb-clear.ts, src/game/hud/hud-numbers.ts, src/game/hud/magic-orbs-view.ts, src/game/fx/shock-numbers.ts,
src/game/fx/terrain-fx.ts, their tests, and the named documents

Test: each display fix has a test that fails without it; with the flag off numbers land where they did

Acceptance: real-game 1280x720 shots with the switch on looked at; no change for players with the switch off
