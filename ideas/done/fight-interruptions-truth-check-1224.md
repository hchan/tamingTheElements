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

- Fullscreen showed only the canvas, so the pause dialog, prompts and hints were off screen. The page is now the
  target, and leaving the fight still ends fullscreen (`src/game/boot/phaser-config.dom.test.ts`).
- A lost graphics context froze the picture while an offline fight ran on. The fight is now held and a message shows
  (`src/game/scenes/arena-context-loss.dom.test.ts`, `src/game/boot/context-loss-notice.dom.test.ts`).
- The computer's give-up timer counted while paused (`src/game/app/ai-concede.test.ts`).
- Ctrl or Command shortcuts held game keys, and a key let go under Command could stay held
  (`src/game/input/key-map.test.ts`).

Left: `ideas/brainstorm/fight-interruptions-leftovers-1224.md`. Browser behaviour is not yet run.
