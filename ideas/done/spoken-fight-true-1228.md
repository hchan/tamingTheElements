---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A screen reader hears every knockout of a fight once, with no old chatter in front and nothing over the pause dialog

## Goal

Play whole real matches (1v1, 3v3, Online with late remote input), record every line written to the live regions with its
tick, and compare it with what the sim did. Fix faults a player would notice. First known gap: the Online match-over line
and banner still follow the predicted event.

## Files

- `src/game/a11y/announcer.ts`
- `src/game/hud/round-announcer.ts`
- `src/game/hud/tag-fx.ts`
- `src/game/scenes/Arena.ts`
- `docs/ACCESSIBILITY.md`
- `src/game/a11y/announcer-kept.test.ts`
- `src/game/scenes/arena-paused-lines.dom.test.ts`
- `src/game/app/online-rollback-truth.dom.test.ts`
- `src/game/hud/round-announcer.test.ts`
- `src/game/hud/tag-fx.test.ts`
- `src/game/scenes/arena-duck-pause.dom.test.ts`
- `src/game/scenes/arena-second-pad.dom.test.ts`
- `src/game/net/play-once.ts`
- `src/game/net/play-once.test.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/hud/round-view.ts`
- `tests/repo/presentation-coverage.test.ts`
- `src/game/hud/result-count.ts`
- `ideas/done/online-rollback-truth-1228.md`
- `ideas/done/online-says-what-happened-1228.md`

## Outcome

Recorded every live-region write of five bot fights (1v1, 3v3, a pause, a leave) and two Online matches over a lossy,
delayed link (one with 632 rollbacks), using the real Arena on a stubbed Phaser. Recordings were temporary probes.

Fixed:

- 3v3 knockouts went unsaid (6 in one fight, 1 in another): the 6 s repeat rule and the 3-line queue dropped the tag
  line. Test: `src/game/a11y/announcer-kept.test.ts`.
- The knockout that ends a round was read twice ("elemental defeated", then "K.O."). Same test.
- Old chatter was read in front of "K.O." and "Time over.". Same test.
- A line already waiting was queued again ("You are burning." three times). Same test.
- Waiting lines were read over the pause dialog. Test: `src/game/scenes/arena-paused-lines.dom.test.ts`.

Each of these tests was run against the old sources and failed there.

Not faults, against the first guess:

- The Online match line and banner cannot name a predicted winner: the deciding round ends 60 ticks before the match
  does and the rollback window is 8. `src/game/app/online-rollback-truth.dom.test.ts` now pins that.
- The Online round banner's verdict line does come from the predicted event, but the result card covers it for all the
  60 ticks it would be up, and the card is already corrected from the confirmed fight.

No round start, result or match line was missing or wrong, no banned word was written, and nothing was written after the
fight was left.

Unproven:

- No real screen reader or browser run.
- The urgent "Fight!" comes about 2.6 s after the long round result line and may cut a reader off in it.
- Online knockout and tag lines are said from predicted ticks; none was wrong in the two recorded matches.
