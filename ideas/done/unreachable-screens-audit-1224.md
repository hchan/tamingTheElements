---
status: done
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# unreachable-screens-audit-1224

Goal: find out which screens a normal production player can and cannot reach from the main menu, and leave no dead ends (dead links, Back to the wrong place, reachable placeholders, text pointing at a screen the player cannot open).

## Outcome

Route map (production build, followed from the code). "Menu" means the five main-menu entries.

| Route | How a player gets there | Back / Escape |
| --- | --- | --- |
| main | start; unknown or empty hash | none |
| tour | menu: World Tour | own Back to the main menu |
| arcade (`#versus`) | menu: Versus | own Back to the main menu |
| online | menu: Online | main menu |
| settings | menu: Settings | main menu |
| help | menu: Help | main menu |
| guide | Help | Help |
| tutorial | Help; "Practise" on a hero panel (Versus and World Tour pickers) | lesson: Help; hero drill: Versus |
| training | Help | Help (Escape pauses while the match runs) |
| wiki | Help | Help (changed by fight-and-help-truth-leftovers-1224, merged into this branch) |
| about | Help | fixed: Help (was main menu) |
| storyMode | Help: "Watch the story" | fixed: Help when it ends or is skipped (was main menu) |
| keyBindings | Help; Settings | fixed: the one it was opened from (was main menu) |
| replay | Settings > Advanced; a shared `#replay?t=` link; after a story battle | fixed: Settings when opened there, else main menu |
| newGame | no link; typed hash only | main menu |
| garrison | linked only by story screens (objectives, story battle results, hero details, new game); typed hash | main menu |
| currentObjectives | linked only by story battle results; typed hash | main menu |
| battleground | passed through by the objectives screen; typed hash (redirects to garrison) | main menu |
| loading | garrison buttons; typed hash with no pending battle goes to main | none |
| victory | after a story battle; typed hash | own links, main menu |
| defeat | nothing opens it (a loss shows on victory); typed hash | own links, main menu |
| character | no link; typed `#character_<id>` with a story-save id | garrison |
| race | no link; typed `#race_<id>` | main menu |
| exit | typed hash only | fixed: empty page now has a Back link |
| gameMaster | development and test builds only | main menu |

Fixes (each seen failing first): `src/ui/return-to.dom.test.ts`, `src/game/app/flow-screens.dom.test.ts` (story), `src/game/app/replay-viewer.dom.test.ts` (Settings), `src/game/app/training-truth.dom.test.ts` (Training Escape). A typed address still goes Back to the main menu, so no browser spec needed a change. The route map is pinned by `src/ui/route-map.dom.test.ts`: a new route that nothing links to fails it, as does a dead link on a linked screen.

About also said you snag opponents "into your garrison", a screen the menu does not lead to; the sentence now says what World Tour, Versus and Online are (`src/ui/screens/ui-pure-exports.test.ts`).

Browser check on the PC (temporary spec, 1 passed): `.scratch/shots/exit-typed.png`, `about-from-help.png`, `help-after-about.png`, `key-bindings-from-settings.png`, `replay-from-settings.png`, and on the merged tree `about-new-words.png` (with the Wiki going back to Help).

Left as is:

- Hero details (`character`): it shows one hero of an old story save and needs that hero's id. Its natural parent is the garrison, which the menu does not lead to. The hero panel on the Versus and World Tour pickers already describes each hero.
- `race`: old story numbers, which differ from Versus; no natural place.
- The story cluster (newGame, garrison, currentObjectives, battleground, loading, victory, defeat): old story code stays and the menu is fixed by the owner.
- Hero drill opened from the World Tour picker leaves to Versus (`src/game/app/tutorial.ts` was held by another builder).
- Tester options (Settings > Advanced > Cheats) speak of the Garrison, which only a typed address opens. A playtest tool, so wording left.

Deletion candidates (not deleted): the race screen, the hero details screen, the `exit` placeholder, the `defeat` route.
