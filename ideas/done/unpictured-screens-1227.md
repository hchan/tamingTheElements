---
status: done
added: 2026-12-27
priority: medium
sim: no
class: visual
size: S
---

# unpictured-screens-1227

Goal: several screens changed recently and were never looked at in a real browser. Take real-game screenshots, look at them, and
fix what a player would notice (overlap, clipped or unreadable text, wrong or stale words). Finding nothing wrong is a valid
result.

Screens: World Tour fight mid-fight; 3v3 Versus fight with status chips; results page after a 1v1 loss and the two-player results
page; the paused Bonus Stage; the "not saved" storage notice during a live match; the Board section of Help, with its stated
controls checked against the code.

Background: [fight-screen-overlap-sweep-1224](../done/fight-screen-overlap-sweep-1224.md),
[board-help-section-1224](../done/board-help-section-1224.md),
[saved-progress-truth-check-1224](../done/saved-progress-truth-check-1224.md),
[fight-interruptions-leftovers-1224](../done/fight-interruptions-leftovers-1224.md).

Acceptance: each screen listed with its result; each fix has a unit or dom test that fails on the old code.

## Outcome

Real-game screenshots on the PC (under `.scratch/shots/`; after-fix pictures under `.scratch/shots/after/`).

| Screen | Result | Fix and test |
|---|---|---|
| World Tour mid-fight | HUD, action bar, stage chip fine. Big white damage numbers sit side by side and can read as one ("30109145"), and "TAG!" or the day and weather labels can cross a number for under a second | None: `fight-screen-overlap-sweep-1224` item 7 left this class; the stepped sim exaggerates it. `.scratch/shots/tour-later.png` |
| 3v3 with status chips | Chips and "+N more" fine. A gem can cover part of a floor patch chip (by design: chips sit under the fighters and pickups) | None |
| Results, 1v1 loss and two players | Words fine. Buttons were off centre and touched the panel's left edge | Fixed: `.scratch/shots/after/loss-1v1-1280.png`, `.scratch/shots/after/two-players-1920.png`; `tests/repo/results-and-key-caps-css.test.ts`. The join box still straddles the panel's left edge without covering anything |
| Bonus Stage paused | "Time, score, paused" fine at 1280, 1366 and 1920 | None |
| "Not saved" notice and a notice arriving mid-fight | The game shrinks to fit; nothing clipped | None |
| World Tour stage card (seen on the way) | The two tag keys ran together and read as "90" | Fixed: key caps with a space between them, `.scratch/shots/after/blocked-tour-card.png`; `src/ui/screens/tour.dom.test.ts`, `tests/repo/results-and-key-caps-css.test.ts` |
| Help, Board section | Fine; every stated control matches the code (with the give-up question open, Esc drops the question rather than leaving) | None |

