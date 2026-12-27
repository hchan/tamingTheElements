---
status: done
class: bug
added: 2026-12-27
priority: medium
sim: no | size: small | blocked-by: none
---

# Team fights look and read right now that the partner assist is live

The partner assist went live in SIM_VERSION 183 (assist-golive-1227). Not yet seen on screen since then: an assist during a tag, a knockout or a
super; 3v3 with the assist chip and both benched heroes shown; and the Versus gamepad line on team select with tag teams.

Goal: play these in the real game, fix what a player would notice, and write down what was looked at.

Acceptance: real-game pictures of each case at 1280 and 1024 wide with no overlapping or cut-off text and no hero stuck, hidden or left on screen;
each fix has a test that fails without it. If nothing is wrong, close this with the list of what was checked.

## Outcome

Fixed: the called partner was never drawn. The sim keeps it `benched` while it is on screen (FUN-DESIGN 2.31b) and the body layers hide a
benched hero, so the chip said ASSIST ON and an attack came out of nowhere. `src/game/views/assist-stage.ts` now hands the body layers a
view without that flag for the called partner. Test: `src/game/views/assist-stage.test.ts` (also `src/game/scenes/arena-lazy-views.test.ts`
for the pose layer, and a body count in `tests/e2e/assist-hud-shot.spec.ts`, long gate).

Looked at in the real game at 1280x720 and 1024x768, seen fine after the fix:

- 2v2 against the computer: the assist arriving, acting and leaving; a tag pressed during it (refused, "Can't swap: assist running") and
  after it; the point hero knocked out with the assist out (the partner comes in); a super with the assist out; the computer calling its own.
- 3v3 against the computer: both benched heroes and the chip on the HUD; tagging the third hero; assist; a knockout with the assist out.
- Versus team select with teams of 2 and 3 (two players on one screen) and of 3 against the computer: the gamepad line.

Seen and left alone (neither is from the assist; both files were out of bounds here): on a scrolled team select, rows show beside the
sticky subtitle (`main.css`); the rising "SINDAROSA IN!" text brushes the orb row for a moment (`src/game/fx`).

Not checked: the ASSIST banner fading out (manual stepping holds it up), a physical gamepad, and auras or rings on the partner.
