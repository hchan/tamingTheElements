---
status: done
priority: medium
added: 2026-12-30
sim: no
size: S
class: bug
---

# A Freeze press with no foe to freeze does nothing and says nothing

A water hero with magic on has a ready, paid-for Element box. With the foe out of Freeze reach (or dashing,
invulnerable, rooted or root-immune) the sim refuses the cast and spends nothing, and no line was shown.

## Outcome

Fixed: once the sim can no longer take the press, "Can't freeze the foe right now" shows above the action bar
(`src/game/hud/freeze-refusal.ts`). Nothing is said if the hero was busy, stunned or silenced meanwhile.
Test: `src/game/scenes/swap-freeze-refusal.dom.test.ts`. Not checked in a browser.
