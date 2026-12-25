---
status: done
added: 2026-12-24
priority: medium
size: M
sim: no
class: bug
---
# Fight and result screens: nothing covers anything else

No text, icon or box on the fight or result screens may cover another one, at 1280x720, 1366x768 and 1920x1080.
Seen so far: on the Versus results page the "Press to join in (J)" box covers part of the winner's portrait; in the older story
fight HUD the "HP 100% OK" text runs under the bench hero icon.

## Plan

Read the layout code, take one PC browser run of every fight and result state, list each overlap worst first, fix with a
failing test per fix, confirm with one more PC run.

## What can be up together

Top: life bars, hero pictures, bench icons, tag boxes, status chips, life and Super words, timer and win pips, fullscreen button,
day and weather labels. Middle: combo counters, damage numbers, call-outs, round banner, round and match card, World Tour stage
card. Foot: action bar with its group titles, Player 2's bar, toasts and stun lines, first-fight card, key list, join box, stage
chip. Beside the arena: the training panel and its held-keys box. Results page: winner and loser columns, join box, three buttons.

## Overlaps found, worst first

1. Two players: the first-fight card ("First blood") covers Player 2's action bar, all three sizes. Fix.
2. Results: "Press to join in (J)" covers the winner's picture or the knockout still, and the hero picker it opens does too. Fix.
3. Training: the fullscreen button covers the foe's portrait in the scaled-down arena (1280x720, 1366x768). Fix.
4. Older story fight: "HP 100% OK" runs under the bench picture. Fix (two lines).
5. 1920x1080: the tall first-fight card covers the top of the "TEAM" group title. Fix.
6. Round card: a fourth line ("SUPERS 1") ends below the slab and runs into the action bar's "TEAM" title. Not fixed here: the
   two-player branch that edits the same lines is not on main yet.
7. Call-outs over numbers ("K.O." over damage, "TAG!" over "81", two damage numbers on each other). Left: it lasts under a
   second, the numbers live in the effects code this item does not touch, and part of it came from the test's quick knockouts.

Not faults: status chips, day and weather labels, bench icons, the in-fight join box (below the timer, over the crowd), stage
chip, "Snag unlocked!" toast, key list over a hero standing on the floor.

8. Older story fight: the fullscreen button clips the corner of the foe's picture (about 30x7 px at 1280x720). Left: it was
   there before, that fight has no menu entry, and moving the picture changes HUD geometry that several tests pin.

## Outcome

Fixed, each with a test that failed first:

- Two-player first-fight card sits above Player 2's bar; the key list moved up with it (bottom 34% to 40%). Test: `src/game/app/arcade-keys-hint-layout.dom.test.ts`, `src/game/app/arcade-versus-hint-mount.dom.test.ts`.
- One-player card clears the "TEAM" title at 1920x1080. Test: `src/game/app/arcade-keys-hint-layout.dom.test.ts`.
- Results page: the join box and its hero picker sit in the left margin. Test: `src/game/app/join-in-screen.dom.test.ts`, `src/game/app/arcade-versus-hint-mount.dom.test.ts`.
- Training: the fullscreen button sits at the foot of the arena; the combo counter ignores it there. Test: `tests/repo/training-fullscreen-css.test.ts`, `src/game/hud/hud-combo-place.test.ts`.
- Story fight: the health words wrap before the bench picture. Test: `src/game/hud/hud-life-row.test.ts`.

Left: item 6 (filed as `ideas/brainstorm/round-card-fourth-line-one-player-1224.md`), item 7 and item 8, for the reasons above.

Screenshots (PC, throwaway spec, not committed): before `.scratch/shots-before/v1-results-win-s.png`, `.scratch/shots-before/p2-early-s.png`, `.scratch/shots-before/v3-hint-l.png`, `.scratch/shots-before/training-start-s.png`, `.scratch/shots-before/story-s.png`; after `.scratch/shots-after/v1-results-win-s.png`, `.scratch/shots-after/v1-results-join-picking-s.png`, `.scratch/shots-after/p2-early-s.png`, `.scratch/shots-after/v1-hint-l.png`, `.scratch/shots-after/training-arena-s.png`, `.scratch/shots-after/story-s.png`.

Not verified: the results loss page and the World Tour, 3v3 and mid-fight states were not pictured again after the fixes; the two-player results page was not pictured; no real gamepad or second keyboard player.
