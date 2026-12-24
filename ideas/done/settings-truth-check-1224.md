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
