---
status: done
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# Fight interruptions truth check

Find out what happens to a player when something interrupts a fight (focus loss, hidden tab, sleep, lost graphics
context, resize and fullscreen, browser dialogs and shortcuts, Pause at awkward moments) and fix what is wrong.

## Outcome

Fixed, each with a test that failed first:

- The computer's give-up timer counted while paused (`src/game/app/ai-concede.test.ts`).
- Ctrl or Command shortcuts held game keys, and a key let go under Command could stay held
  (`src/game/input/key-map.test.ts`); the shortcut no longer sends its game key for one tick either
  (`src/game/input/keyboard-agent.test.ts`).

Also found here, fixed by other branches: a lost graphics context (`load-failure-truth-check-1224`) and fullscreen
hiding the pause dialog (`size-options-truth-check-1224`).

Left: `ideas/brainstorm/fight-interruptions-leftovers-1224.md`.

Seen in a real browser (temporary Playwright spec, never committed; all 4 tests passed, two after moving them to Training, where
the dummy never hits): a held walk key stops when the window loses focus (under 3 px of drift), and Control with a game key
moves the hero 0 px where the plain key walks 93 px.
