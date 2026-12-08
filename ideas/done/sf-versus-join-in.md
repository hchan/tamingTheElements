---
status: done
added: 2026-11-12
---

# Join-in versus

Source of the idea: Street Fighter II / Marvel vs Capcom. A second player can press start during a single-player run to challenge, winner continues (SFII). Needs a second input device or the shared keyboard split.

## Progress

Scope (2026-11-29, git grep): join-in model (`join-in-model.ts`) and in-fight screen (`join-in-screen.ts`, J key, hero pick, restart on same seed with `local` pick) already exist and are wired into `arcade-versus.ts`. Tester mode and a two-player keyboard split (`pick.local`) exist. Missing: join-in from the results screen and from World Tour fights.
Built: results screen of a single-player Versus fight now offers "Press to join in (J)"; pick a hero and the rematch starts as two-player (non-sim, `arcade-versus.ts`, dom test). No src/core change.
Left: World Tour fights (`tour-match.ts`, would need a same-heroes Versus launch from a Tour node); live swap mid-fight (needs src/core input sources, sim work).
