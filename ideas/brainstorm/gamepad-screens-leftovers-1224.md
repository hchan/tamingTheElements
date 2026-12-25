---
status: idea
added: 2026-12-24
priority: low
class: bug
sim: no
---

# Gamepad leftovers from the all-screens check

Found by reading the code while doing `gamepad-all-screens-truth-check-1224`. None was run in a real browser.
In rough order of how soon a gamepad-only player meets them.

5. **Board** has no pad way to leave except Back twice (give up), then the end card (`src/game/scenes/Board.ts`).
6. **Native alert and confirm boxes** cannot be answered by pad: `src/ui/screens/garrison.ts:54`, `src/game/app/flow-screens.ts:74`, `src/ui/screens/settings-sections.ts:79` (`src/ui/tester/install.ts:43` is tester only). A on a locked Garrison mode opens one. Proposed: in-page dialogs with `aria-modal`, which the menu keys already handle.
7. **Join mid-fight is keyboard only** (`src/game/app/join-in-screen.ts:115`); a second pad cannot join, and the prompt names only the key. Two players can still be chosen before the fight.
9. **Versus splash in World Tour** says "Press Enter, Space or tap to skip" (`src/ui/screens/tour.ts:237`); A does not skip it (it ends by itself after 1.2 s).
10. **A pad that comes back with a different index** is not picked up again in the same fight or picker (`src/game/platform/input/pad-select.ts:36`).
11. **Typing and files.** The display name, chat, replay paste box and the file choosers need a keyboard or mouse.
12. **A pad press is not a browser user gesture**, so it may not start audio, fullscreen or a file chooser.
13. **A swap button held as a fight starts counts as a swap** (`padSwapDown` in `src/game/input/keyboard-agent.ts` starts empty).
14. **Tester panel over the pause dialog** (tester mode): the menu keys take the first visible modal (`src/ui/pad-nav.ts`, `scopeOf`), so they stay in the pause dialog under the panel (`src/ui/tester/panel.ts:206`). Proposed: take the topmost modal.
15. **The LB/RB hint is hidden against the computer.** The gamepad line sits in the "Keys for two players" fold (`src/ui/screens/arcade-versus.ts:203`, `:392`). Proposed: show it in both modes.
