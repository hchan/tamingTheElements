---
status: done
added: 2026-12-21
size: S
priority: high
sim: no
class: process
---

# Trim tests/e2e/ability-fx.spec.ts

Owner top priority: a full e2e run of 30 min or less. The spec is 16 tests, 156 s on the PC (job raw-20261221-152940-short-d5b539).
Merging boots saved only 7% (job raw-20261221-153711-short-82a752, reverted). Plan: drop cast-only "no page errors" tests whose
ability has unit/sim coverage and whose race fights in another e2e spec that fails on page errors; tighten the supers' expect.poll.
Goal: cut 20% or more.

## Result (2026-12-21, reverted, under 20%)

- Before: job raw-20261221-160848-short-37c9d0, 16 passed, job 151 s (2m26s), load1 avg 10.2.
- After (dropped crimson-fire and curomo-primary; supers `frames()` then `expect.poll` with `intervals: [50]`): job raw-20261221-161723-short-83a610, 14 passed, job 131 s (2m07s), load1 avg 8.7. Cut 13%, below the 20% bar.
- Coverage found: crimson-fire is cast and error-checked by crimson-fire-cue-shot.spec.ts (unit: src/game/fx/crimson-fire-cue.test.ts); curomo-primary (Ice Shock) by ice-shock-fx.spec.ts and cast-tint.spec.ts (unit: melee.test.ts, cc-iced.test.ts). Kept: rock-pellet, strangling-branches, ishimi-blast (unit coverage exists, but no other e2e spec casts them).
- Next: also drop the three remaining cast-only tests (about 20 s more, reaching about 25%) if the owner accepts the loss of page-error checks on those casts; the diff is commit b29dae8f6 (reverted).

## Outcome

Kept 13% (151 s -> 131 s, jobs raw-20261221-160848-short-37c9d0 / raw-20261221-161723-short-83a610): dropped the crimson-fire and curomo-primary cast-only tests (covered by crimson-fire-cue-shot, ice-shock-fx and cast-tint specs) and set the supers poll interval to 50 ms. Coordinator kept it below the 20% bar because it loses no coverage. rock-pellet, strangling-branches and ishimi-blast stay (their only e2e page-error check).
