---
status: done
added: 2026-12-24
priority: medium
sim: no
size: S
class: bug
---

# Settings and Help leftovers from the settings play-test

Left open by [settings-truth-check-1224](../done/settings-truth-check-1224.md). Reproduce each before fixing.

1. The tester "Unlock full garrison" checkbox promises something no menu leads to.
2. A reload right after a key rebind or a reset can lose it (async save).
3. Settings does not show the Ctrl-M mute shortcut.
4. Two-player: Player 1 keys that Player 2 uses are dropped without saying so.
5. "Press Save to keep your changes" although several settings apply at once.
6. The "stay on this device" note misses damage numbers, playtest recording and deadzone.
7. Help, Board: "The computer is player two" may be out of date.
8. ideas/done/hard-vs-normal-ai-feel.md says the saved difficulty drives World Tour.

## Outcome (2026-12-24)

Seven were real and are fixed; item 7 was not.

1. Checkbox removed: the Cheats button already applies the Full cheat, which fills the garrison, and no menu reaches the
   garrison. Test: `src/ui/screens/settings-truth.dom.test.ts`.
2. A key change is noted in localStorage before the async save and finished at the next start. Test:
   `src/game/app/main-pending-keys.dom.test.ts`.
3. The Sound section names Ctrl-M. Test: `src/ui/screens/settings-truth.dom.test.ts`.
4. The Versus two-player key sheet lists the Player 1 keys that are off. Test:
   `src/game/app/arcade-versus-hint-mount.dom.test.ts`.
5. The intro says which choices need Save. Test: `src/ui/screens/settings-truth.dom.test.ts`.
6. The note also names World Tour and Board progress, damage numbers, playtest recording and the gamepad deadzone. Test:
   `src/ui/screens/settings-truth.dom.test.ts`.
7. Not real: on main the Board has no two-human mode and no choice of opponent side, so the computer is always player
   two. Help unchanged.
8. Sentence corrected (the World Tour level comes from the stage table).

The checkbox's style rule is gone from `src/ui/styles/main/04-settings.css` too
(`tests/repo/css-selectors-referenced.test.ts` demands it). Nothing left open.
