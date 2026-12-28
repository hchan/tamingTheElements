---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Online says a round result from the confirmed fight, and a trade keeps both damage numbers

## Goal

Online result cards count only confirmed ticks. Check three smaller places where a rolled-back prediction can still
reach the player, and fix the real ones: the crowd-control chips, the spoken result line of a round that ends on time
over, and a corrected hit that gets no damage number because it counts as already played. Measure the cost of the
confirmed count.

## Outcome

Checked on two rollback sessions over a simulated delayed and lossy network (12 bot matches, 24 peer views).

- Crowd-control chips: not a real leak. Online never turns crowd control on, so no such event happens (0 in all 24
  views). `src/game/app/online-rollback-truth.dom.test.ts` now fails if Online turns it on.
- Spoken round result: real (10 of 24 views heard at least one line that differed from the confirmed fight). Online now
  says it once the confirmed count reaches that round end. Test: `src/game/app/online-rollback-truth.dom.test.ts`
  (fails without the fix on the time-over case).
- Missing damage number: real (7 of 7084 hits never got one). `PlayOnce` counted by source and kind, so one side of a
  trade took the place of the other. The subject now counts, and the same matches lose none. Test:
  `src/game/net/play-once.test.ts`.
- Cost of the confirmed count, measured (vitest on the Mac, load about 9, 4500 ticks of bot fighting, neither match
  over): 1v1 about 310 to 330 ms in total, 3v3 about 320 to 350 ms; 0.07 to 0.08 ms per tick on average, p99 0.1 to
  0.2 ms, worst 2 ms. That is under 1 % of the 20 ms tick on average, so it does not matter.
- Also fixed a guard failure carried in from the branch below: the `hazardHit` exemption in
  `tests/repo/presentation-coverage.test.ts` was stale, because the result count now reads that event.

Unproven or left:

- The match-over line and the round banner still follow the predicted event (the card under the banner does not).
- A hit whose source changes on correction can show its number twice (seen once in the trace of a trade).
- A correction that puts another fighter's hit under an id already shown would still be dropped by the effect and sound
  de-duplication. It did not happen in the 24 views.
- The spoken line now waits about 160 ms, longer if the network stalls, and is not said if the link dies in that gap.
- No browser, screen reader or slow-device check.

## Files

- `src/game/net/play-once.ts`
- `src/game/net/play-once.test.ts`
- `src/game/hud/round-announcer.ts`
- `src/game/hud/round-result-view.ts`
- `src/game/hud/round-view.ts`
- `src/game/app/online-rollback-truth.dom.test.ts`
- `tests/repo/presentation-coverage.test.ts`
- `src/game/hud/result-count.ts`
- `src/game/scenes/Arena.ts`
- `ideas/done/online-rollback-truth-1228.md`

