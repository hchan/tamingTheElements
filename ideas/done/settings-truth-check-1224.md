---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# Settings truth check

Check that every control on the Settings screen does what its label says in a real match, and fix what does not: apply,
persist through reload, undo. Fixes get a unit or dom test seen failing first.

## Outcome (2026-12-24)

Four bugs fixed, each with a test seen failing first:

- Difficulty and Garrison Sort Order did nothing a player could see (only the garrison battles read them, and no link or
  button leads there; tester mode adds none): both controls are gone, the saved values are kept.
  Tests: `src/ui/screens/settings.dom.test.ts`, `src/ui/screens/settings.test.ts`.
- Versus "Keys for two players" was a fixed copy: it ignored Key Bindings and named the tags 3 and 4 (they are 9 and 0).
  Tests: `src/ui/screens/arcade-versus-keys-sheet.dom.test.ts`, `src/game/app/arcade-versus-hint-mount.dom.test.ts`.
- Hero cards always named the default ability and trap keys. Test: `src/ui/screens/hero-info.test.ts`.
- The second-player join key was fixed at J, so under the fighting-game layout (or any rebind onto J) Player 1's attack
  opened the hero picker. It is now J only while Player 1 leaves J free. Test: `src/game/app/join-in-screen.dom.test.ts`.

The garrison campaign code and the save fields stay; it is still reachable by typing its address.

Shown in a real browser (PC, throwaway spec, not committed): size, reduce motion, high contrast and music volume survive a
reload and can be undone; rebound keys reach the hero card and the action bar; J fires the first attack once bound and not
after Reset; the join prompt reads (B) while J is bound and (J) after; the two-player sheet leaves out Player 2's keys.
Game speed: one attempt ran faster on the turbo setting (10.0 against 7.5 and 5.7 ticks per second), the attempt before
showed no difference (software rendering caps the steps per frame), so it rests mainly on the code and unit tests.
Not shown in a browser: that volume is audible, pad buttons and deadzone, damage numbers, playtest recording.

Seen, not changed: "Unlock full garrison" (tester mode) promises a garrison no menu leads to; a reload in the instant
after a rebind can drop it (the write is not awaited); no Settings control shows the Ctrl-M mute.
