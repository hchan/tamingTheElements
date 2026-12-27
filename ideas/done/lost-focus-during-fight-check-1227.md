---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# Leaving the game window mid-fight never leaves a player stuck

Real window focus loss (switching window or browser tab in a fight) has not been tried. Risks: a held key or gamepad button stays down, sound keeps
playing or stays silent, the fight fast-forwards on return, an Online match stalls for the other player, a menu loses its place.

- Goal: check each case (keyboard, two players on one keyboard, gamepad, pause menu, round intro, Online) against the code and with local tests.
- Acceptance: every fault found is fixed with a test that fails without the fix, or written up here.

## Outcome

Three faults fixed, each with a test that failed before the fix. Checked with local tests only (no real browser or gamepad).

1. Held key at focus loss: blur already released it. Fixed: a tab hidden with no blur left it held
   (`src/game/input/keyboard-agent.test.ts`, `src/game/scenes/leave-window.dom.test.ts`), and left it showing in Training's "Keys held"
   (`src/game/app/training.dom.test.ts`). Gamepad already right: it is read live, and a swap button still held does not fire again.
2. Two players on one keyboard: both released on blur; hidden-only fixed by 1 (`leave-window.dom.test.ts`).
3. Blur, hidden, both, either order: already right for every order with a blur (one pause, one menu, one resume). Hidden with no blur holds
   the sim and runs on when shown, with no menu: by design (`tests/e2e/pause-reasons.spec.ts`).
4. Round intro, KO, result screen, super banner, open pause menu, tutorial and training: already right. The pause holds the ticks, a
   finished match ignores it (`src/game/scenes/arena-pause.test.ts`) and the banners check `paused()`. A window already unfocused when a
   fight mounts gets no blur, so that fight runs; left as it is.
5. No fast-forward on return: already right (`leave-window.dom.test.ts`). Online catch-up is bounded, by design (`online-tuning.ts`).
6. Sound and music: already right or by design: cues are silent while away, none queue up, music may go on under a pause
   (`sound-truth-check-1224`).
7. Online: by design (docs/NETCODE.md "Hidden-tab policy"). The peer of a hidden tab reads "Your opponent switched tabs; waiting for them.";
   after 30 s the match ends with no winner. Held keys are now released on hidden too (fix 1). Blur alone releases keys; the match goes on.
8. Focus: already right on open and close. Fixed: clicking back into the window beside the buttons moved focus to the page body, so Enter
   and Space no longer worked the pause menu (`src/game/a11y/pause-dialog.dom.test.ts`).
