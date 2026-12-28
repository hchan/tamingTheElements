---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Online result cards now count only the fight both players agree on

## Goal
In an Online fight the game predicts the rival's keys and re-runs ticks when the real ones arrive. What the player sees and
hears, and above all the round and match result cards, must match the fight both sides agree on.

## Outcome
The result cards counted the events of predicted ticks, so hits, damage, snags and traps that a rollback took back stayed in
the numbers, and the two players read different figures for one fight. The Arena now publishes the session's command log,
and the result view counts the fight a second time from final ticks only (`src/game/hud/result-count.ts`). Winners and round
scores were already right. `src/game/app/online-rollback-truth.dom.test.ts` holds both peers' cards against a run of the
confirmed commands (K.O., time over, drawn rounds); three of its cases fail with the old result view.

Seen and left alone:
- A super flash, hit sound or damage number from a predicted tick cannot be un-played.
- `PlayOnce` drops a corrected event that keeps its id, so on rare occasions a real hit gets no number, and on time over the
  spoken verdict and detail can come from the predicted tick.
- The crowd control chips are fed predicted events until the round resets.

## Files
- `src/game/hud/result-count.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/scenes/Arena.ts`
- `src/game/app/online-rollback-truth.dom.test.ts`
- `ideas/done/online-rollback-truth-1228.md`
