---
status: done
added: 2026-12-29
priority: medium
sim: no
class: docs
---

# Check that the screen tells the truth about the Run stun break

A hero hit while running has spent that run, so cannot break until the cooldown ends. The Run tile, the stun line, the refusal line and the words should say nothing else.

## Outcome

The screen was already right: with real sim states, the tile, the stun line and the refusal line offer the break exactly when the sim takes a press (Run ready, mid-run, cooldown ending inside the stun, rooted, player 2, after a tag). The words left out that a stun during a run spends it: Help's "Break free" lesson and both Run tooltips now say so. No rule or number changed.

Guard held during a stun raises no shield but still makes the sim refuse the break. The tile and stun line offer nothing then, which is true. Letting go on the same tick as the Run press works; a press made under Guard is lost. The Run tooltips now say to let go of Guard. The Help lesson is at its 100-character limit and does not.

Tests: `tests/repo/help-words-match-rules.test.ts`, `src/game/hud/run-break.test.ts`, `src/ui/screens/help-run-lessons.test.ts` and `src/core/data/text-ids.test.ts`. No real-game screenshot was taken.
