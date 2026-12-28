---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The recent fight fixes were read against each other and no fault a player would notice was found

## Goal
Find faults a player would notice that come from two recent fight fixes acting together (round end and next round, pause, rollback, tag or knockout mid-move, spoken reports, sounds, HUD boxes changing hero) and fix them.

## Files
- `src/game/scenes/Arena.ts`
- `src/game/hud/assist-indicator.ts`

## Outcome
No code or test changed. This was a reading check of the merges since 2026-12-26; no suspicion survived it, so no failing test was written.

Read, with the suspicion each one raised:
- Round end and next round: the swap-refused line, a waiting trap press, bench support marks, crowd-control wards, motion ramps and the tag call are each cleared by the new round or drop themselves outside the fight.
- Pause: offline, no events arrive while paused. Online, lines wait while the match menu is open and the next urgent line folds them in.
- Rollback: cast sounds are remembered by slot and ready tick, result cards are recounted from final commands, and a withdrawn knockout takes its banner back.
- Tag and knockout: the tag pill, the Tag box, the refusal line and the assist chip read the same sim bits, including the new assist one.
- Sounds: trimmed samples are disconnected with the battle, and match-end sounds play outside its buses.
- Arena state across matches: each match or board fight builds a new scene.
- HUD boxes changing hero: no two heroes list the same ability, so a tag does not sound like a cast.

## Unproven
- Nothing was run in a browser, so overlaps between text boxes and real sound timing are not covered.
- Views that only draw (poses, effects, menus) were not read for interactions.
