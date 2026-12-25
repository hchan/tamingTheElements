---
status: done
added: 2026-12-24
priority: medium
size: S
sim: no
class: bug
---
# Fight hints and Help say only what is true: the leftovers

Found by earlier checks and left. UI and render layer only, no sim change. Each fix has a test seen failing first.

1. The Snag hint in the fight HUD shows against Eternal Void, which can never be snagged.
2. "Super ready." is spoken only at a full meter, though one bar pays for a Super.
3. In a two-player fight a quick round end leaves the key list over the result card, and Player 2's action bar covers part of
   the match card.
4. Help omits that two-player takes Player 1 keys; the Online line does not mention Find an opponent.
5. The Wiki's Back goes to the main menu when opened from Help.
6. The tutorial-lesson2-charge-key-copy note is out of date.

## Outcome (2026-12-24)

All items were real and are fixed on the view side; no sim change.

1. Against Eternal Void there is no Snag hint and no ready glow. Test: `src/game/hud/action-bar-view.test.ts`.
2. One bar pays for a Super, so "Super ready." is spoken when the meter first holds a bar, and not again while one is held.
   Tests: `src/game/a11y/announcer-gaps.test.ts`, `src/game/scenes/arena-feeds.test.ts`.
3. The key list leaves when a round ends, and Player 2's strip steps aside while a result card is up and returns after.
   Tests: `src/game/app/arcade-keys-hint.dom.test.ts`, `src/game/hud/action-bar-view.test.ts`,
   `src/game/hud/round-result-view.test.ts`.
4. Help says which keys two-player takes and names Find an opponent. Test: `src/ui/screens/help.dom.test.ts`.
5. The Wiki is only entered from Help, so its Back and Escape go to Help. Tests: `src/ui/keyboard.test.ts`,
   `src/ui/screens/wiki.dom.test.ts`, `tests/e2e/keyboard.spec.ts`.
6. The tutorial note has a correction line.

Browser (PC, temporary spec not committed): Snag hint against Eternal Void and against another foe, and a two-player round card,
next round and match card at 1280x720.
Screenshots (not committed): .scratch/shots/snag-eternal-void.png, .scratch/shots/snag-other-foe.png, .scratch/shots/two-player-round-card.png, .scratch/shots/two-player-next-round.png, .scratch/shots/two-player-match-card.png.
