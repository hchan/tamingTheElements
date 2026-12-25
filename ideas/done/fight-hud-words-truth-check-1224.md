---
status: done
added: 2026-12-24
priority: medium
class: bug
Sim: no
---

# In-fight HUD words truth check

Check that every sentence, number, key name and label a player reads or hears during a fight is true of the game as
built (`src/game/hud/**` and the in-fight words in `src/game/app/**`). Fix only what is proven wrong, with a unit or dom
test seen failing first.

## Outcome (2026-12-24)

Eight claims wrong, all fixed on the screen side, each with a unit or dom test seen failing against the old source.

| Claim the player read or heard | Truth | Fix | Test (under `src/game/`) |
|---|---|---|---|
| Garrison battle: "Snag unlocked! Press C when the enemy is at 25% health" | 25% or less (`CAPTURE_HEALTH_FRACTION`) | "... at 25% health or less", number from the constant | `hud/action-bar-view.test.ts` |
| Weather box tooltip: "See the weather cards below." | A fight has no weather cards (the sentence is Help's) | Tooltip stops before that sentence | `hud/action-bar-tips.test.ts` |
| Online start, spoken: "Press Shift P to pause." | An online match cannot be paused | Online says "Match started." | `scenes/arena-input-effects.test.ts`, `a11y/announcer-words.test.ts` |
| Lesson 2: "use Charge; the ring shows how far it reaches" | The lesson hero is ranged, so Charge does nothing, and no ring was drawn. Her other attack box is a heal, which emits no hit, so "the other attack" (a first try) could not be finished either | Teaches her third slot: the slot is ringed, the card names Ember Flutter and the bound key, and the lesson ends on its burst | `app/tutorial-lessons-sim.dom.test.ts` (real sim), `app/tutorial-steps.test.ts`; `tests/e2e/tutorial.spec.ts` dispatches the burst |
| First-run card: "Fill the Super meter, then press ..." | One of the three bars pays | "Fill one bar of the Super meter, ..." | `app/first-run-hint-card.dom.test.ts` |
| Two players on one screen: "YOU WIN" / "YOU LOSE", "VICTORY" / "DEFEAT", "You knocked out the enemy" | Those are Player 1's view; a winning Player 2 was told they lost | Banners, result card and spoken lines name Player 1 or Player 2 | `hud/round-announcer.test.ts`, `hud/round-result.test.ts`, `a11y/announcer-side.test.ts`, `hud/round-view.test.ts`, `scenes/arena-tick-pipeline.test.ts`, `platform/local-side.test.ts` |
| Two players, key list: "9 tag, 0 tag 2" and ". tag, , tag 2" in every fight | 1v1 has no partner and 2v2 has one | Tag keys listed only for a team that has the partner | `app/arcade-keys-hint.dom.test.ts` |
| Two players, first-fight card under a preset that shares keys with Player 2 ("Dash L", "Super O") | Those keys drive Player 2 in this mode | The card names Player 1's two-player keys | `app/arcade-versus-hint-mount.dom.test.ts` |

Shown in a real browser (PC, throwaway specs, not committed), under `.scratch/shots/`: `snag-hint.png`,
`weather-tip.png`, `lesson2.png`, `first-run.png`, `p2-ko.png`, `p2-round.png`, `p2-match.png`, `p2-keys-1v1.png`,
`p2-match-card.png` (mid-fade). The online start line is spoken only, so it has no picture.

Seen, not changed:

- A two-player round that ends within 8 s of FIGHT! finds the key list still up over the left part of the result card
  title (`p2-round.png`). This is where the list already sat.

- The last boss, Eternal Void, can never be snagged (`src/core/sim/systems/capture.ts`), so the Snag hint does not hold in
  that one fight.
- Two players on one screen: the other spoken lines ("Your ..." / "Enemy ...", "Super ready", "Low health") are still
  worded for, or limited to, Player 1; PERFECT is shown only for Player 1's flawless round; the end-of-match sound and the
  result card colour follow Player 1.
- "Super ready." is spoken only at a full meter although one bar already pays (late, not false).
- `ideas/done/tutorial-lesson2-charge-key-copy.md` records Charge as usable in lesson 2; it was not.
- Lesson 5 (Weather) cannot be finished by following its card: the bar needs about 34 casts in one round, Fireballs that
  land knock the foe out at about half a bar, and the new round empties it. Casting away from the foe does fill it.
  Lessons 1-4, 6 and 8 finish in the headless sim (`app/tutorial-lessons-sim.dom.test.ts`); 7 and 9-11 were not run.
- Hero drills wait for a hit from each box, and some boxes only heal or boost, so no hit comes: Fiara's Fire Heal
  (run in the sim); by ability kind only, not run: `fire-dance` (Lavax), `adrenaline` (Pax), `rock-armour` (Rokcore),
  `translucent-flame` (Sindarosa), `molten-hide` (Brazgor), `skitter` (Zephra), `mycelium-mend` (Umbrel).
