---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# The partner assist a player chose stays chosen after Change fighters

## Goal

In Versus against the computer with a team of two or three, a player picks Beta or Gamma on a hero's assist chip. Rematch keeps it, but Change fighters (and leaving to the menu and coming back) puts every chip back to Alpha, and the next fight uses Alpha without a word. The picker says it comes back as it was left, so the chip has to come back too.

## Files

`src/ui/screens/kept-pick.ts` `src/ui/screens/team-stack.ts` `src/ui/screens/roster-view.ts` `src/ui/screens/arcade-versus.ts` `src/game/app/arcade-versus.ts`

Merged together with the fire patch lesson fix:

- `src/game/app/arcade-versus-long-run.dom.test.ts`
- `src/game/fx/sim-event-bridge.ts`
- `src/game/fx/sim-event-bridge-more.test.ts`
- `src/game/app/tutorial-steps.ts`
- `src/game/app/tutorial.ts`
- `src/game/app/tutorial-inputs-sim.dom.test.ts`
- `src/game/app/tutorial-saved.dom.test.ts`
- `ideas/done/fire-patch-lesson-needs-the-patch-1228.md`

## Outcome

The chosen assist is now kept per hero with the rest of the Versus picker (`KeptPick`), so Change fighters, a visit to the menu or Help, and the game's Reload page button all bring the chips back as they were left. Test (failed before the fix, passes after): `src/game/app/arcade-versus-long-run.dom.test.ts` for both Change fighters and leaving the screen. The Reload button path relies on the existing carry-over of the whole kept pick and has no test of its own. No browser run.
