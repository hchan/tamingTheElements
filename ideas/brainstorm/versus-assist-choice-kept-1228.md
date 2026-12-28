---
status: idea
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
