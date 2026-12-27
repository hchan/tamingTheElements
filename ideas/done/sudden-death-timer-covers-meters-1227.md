---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# The Sudden Death timer no longer covers the life bars and super meters

Seen in PC pictures of a third-round Sudden Death on the water stage (1280x720):

- the "SUDDEN 29" timer is drawn over the inner ends of both life bars and over the super meters;
- three flat, bright blue octagons lie on the floor and look like unpainted placeholder shapes;
- during a super banner the "Press to join in (J)" box sits on the band and the orb counters draw over it;
- the combo tally can overlap the "WATER +HP" label.

- Goal: the timer and boxes keep clear of the bars, meters and banner; the blue shapes are explained, and painted if they are a real effect.
- Acceptance: a unit test per overlap that fails before the fix, and before and after pictures of Sudden Death and a super banner,
  including high contrast.

## Outcome (2026-12-27)

All four faults were on main and are fixed. No sim change.

- Timer: the one-line 32 px "SUDDEN 29" was wider than the gap between the bars. It is now two 18 px centred lines ("SUDDEN" over
  the seconds), so the word still says it, not only the colour. Test: `src/game/hud/round-announcer.test.ts`.
- Blue octagons: these are the water element gems, a live pickup (`src/game/fx/gem-shapes.ts`, drawn by `gem-view.ts`), not a
  debug drawing. Fire, water and air gems are now muted cut stones (dark bed, shaded faces, grain, pale rim) with the same shapes.
  Tests: `src/game/fx/gem-shapes.test.ts`, `tests/repo/earth-patch-contrast.test.ts` (draw hashes re-recorded for the repaint).
- Super band: the magic orbs are not drawn while the band covers their rows, and the join-in prompt hides (the open hero picker
  stays). Tests: `src/game/hud/magic-orbs-view.test.ts`, `src/game/app/join-in-screen.dom.test.ts`.
- Combo tally: the "WATER +HP" label is the floor chip over a terrain patch. The chip now hides while the tally is over it; combo
  placement is unchanged (compatible with `worktree-agent-a813bfed7efdc0dab`). Test: `src/game/fx/terrain-view-chips.test.ts`.

Seen and left for follow-up:

- Gems draw above the floor chips (depth -0.3 against -0.66), so a water gem can cover chip words.
- The join-in prompt can cover the combo tally in normal play.
- The "FINAL SECONDS" cue overlaps the left life bar.

Pictures (PC, temporary spec, 1280x720, normal and high contrast) in `.scratch/sudden-shots/` of the builder worktree: the timer
sits between the bars, and the super band hides the join prompt and orbs, which return afterwards. A water gem and the chip under
the combo tally were not caught in a real-game picture (the unit tests cover them; `gem-sheet.png` is an offline render of the gems).
`tests/e2e/arcade-rounds.spec.ts` (long gate) has its timer pattern updated for the two lines and was not run in a browser.
