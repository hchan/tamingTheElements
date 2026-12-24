---
status: in-progress
added: 2026-12-24
priority: high
sim: no
size: S
---

# orbs-bar-and-refusals-1224

Goal: close the gaps left by `orbs-prelive-play-check-1224` before Orbs go live: a Cleanse refusal line, refusal lines for
local Player 2, the orb cost in the Element and Cleanse tooltips, the countdown (not the orb need) on a locked box, and
tests that hold with the switch either way. `MAGIC_ENABLED` stays `false`.

Files: src/game/hud/swap-notice.ts, src/game/hud/action-bar.ts, src/game/hud/action-bar-tips.ts,
src/game/scenes/swap-feedback.ts, src/game/scenes/arena-input.ts, src/game/scenes/arena-logic.ts and their tests

Test: a failing-first unit test for each of the four display gaps

Acceptance: real-game screenshots with the switch on looked at; no behaviour change with the switch off
