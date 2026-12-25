---
status: done
added: 2026-12-24
priority: medium
class: bug
size: S
Sim: no
---

# Menu exit and wording leftovers

Three leftovers from the screen and online audits:

1. A hero drill opened from the World Tour hero picker leaves to Versus. It should return where it came from.
2. The tester options talk about the Garrison, which no menu opens.
3. An online connection that closes without an error says the service could not be reached.

## Outcome (2026-12-24)

All three were real and are fixed.

1. A hero drill returns to the screen it was opened from (World Tour, Versus or Help) by Escape, Skip and the done-card button, using the
   return-page helper in `src/ui/keyboard.ts`. A typed address still goes to Versus. Test: `src/game/app/tutorial-return.dom.test.ts`.
2. Opened from a screen a menu reaches, the tester options hide Unlock all abilities, 3-hero team and Hero and save, which act only on
   the old story screens. They still show when the panel is opened on one of those screens. Test: `src/ui/tester/panel.dom.test.ts`.
3. A clean close with no error now says "The online service closed the connection. Try again." Test:
   `src/game/app/online-quick-words.dom.test.ts`.

Pictures (PC run, in the worktree): `.scratch/shots/tour-2-after-escape.png`, `.scratch/shots/versus-2-after-escape.png`,
`.scratch/shots/settings-tester-panel.png`.

Not verified: a real clean close from the online service in a browser; console errors during the drill round trip. A hero picked on
Versus before the drill is not kept after it (the picker is built again). The pause dialog's "Quit to menu" still goes to the main menu.

