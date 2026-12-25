---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# Every lesson and hero drill can be finished by following its card

A player who does what each how-to-play card says must finish lessons 1 to 11 and both box drills and Super for every
playable hero. Measure first in the headless sim, then fix in the tutorial and drill layer, not in `src/core`.
Also the Lesson 9 flake in `tests/e2e/tutorial.spec.ts`: old and new lesson cards were both in the page during a restart.

## Outcome (2026-12-24)

Measured on the real headless sim, event bridge and action bar, by a player that does only what each card says
(`src/game/app/tutorial-sim-testkit.ts`). Fixes are in the tutorial and drill layer; `src/core` is untouched.

| Lesson or drill | Finishable before | After |
|---|---|---|
| Lessons 1, 2, 3, 6, 7, 8, 9, 10, 11 | yes | yes, unchanged |
| Lesson 4 (elements) | finished by itself: lesson 3's Super was still hitting | needs the player's own two hits |
| Lesson 5 (Weather) | only when cast from about 300 px or closer; never from the start spot (480 px), where the foe is knocked out first and the new round empties the bar | card says to move close; yes |
| Drill box 1, Fiara (Fire Heal) | no: a heal lands no hit | yes, when cast |
| Drill box 2, Lavax (Fire Dance), Sindarosa (Translucent Flame), Brazgor (Molten Hide), Zephra (Skitter), Umbrel (Mycelium Mend) | no | yes, when cast |
| Drill box 1, Pax (Adrenaline), Rokcore (Rock Armour) | no | yes, when cast |
| Every other drill box and every drill Super (24 heroes) | yes | yes, unchanged |

- A heal or boost box is picked from the ability data (`kind` is `heal` or `buff`), and counts when its slot goes from
  ready to cooling while that step is up. Its card ends "use it once: press N"; the other boxes say "land one hit".
- Lesson 9 flake: a real overlap, not an early test. The old battle node leaves on Phaser's next frame and its card had
  already taken the new lesson's words. The card is now removed before the old game is destroyed.
- Lesson 5: no training option can prefill the Weather bar (`TickCheats` and `MatchSetup` have none), so the fix is the
  card text.

Tests (each seen failing with its fix taken out), under `src/game/app/`: `tutorial-finishable-sim.dom.test.ts` (lessons 1
to 11, all 24 drills, lessons 4 and 5), `tutorial-restart.dom.test.ts` (never two lesson cards), `tutorial-steps.test.ts`,
`hero-drill-steps.test.ts`; `tutorial.dom.test.ts` covers the action-bar watcher.

In a real browser (PC, 5 repeats, 45 passed; the lesson 1 to 11 walk passed all 5): pictures under `.scratch/shots-tut/`,
`lesson5.png`, `drill-use-fiara.png` and `drill-after-use-fiara.png`, where one real press of Fire Heal moved the drill to
step 2 (throwaway spec, not committed). The router ended with exit 99 because the tree it tested held that uncommitted spec,
so the run is not recorded as proof for a commit.

Not run in a browser: the other seven heal and boost boxes (headless only), and a real Weather fill in Lesson 5.
