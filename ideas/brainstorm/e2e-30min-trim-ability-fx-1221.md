---
status: in-progress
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

## Result (2026-12-21, reverted, under 20%)

Change tried: drop `crimson-fire` and `curomo-primary` cast-only tests, and in the supers add `frames(page)` plus `expect.poll(..., { intervals: [50] })`.

| | job | tests | spec time | load1 avg / max |
|---|---|---|---|---|
| before | raw-20261221-160848-short-37c9d0 (sha d05c527) | 16 | 146 s (job 151 s) | 10.2 / 11.58 |
| after | raw-20261221-161723-short-83a610 (sha 839e766) | 14 | 127 s (job 131 s) | 8.7 / 9.51 |

Cut 13% (13% on job time); loads within 2x, so no re-run. Green, but under the 20% bar, so reverted.

Coverage found per cast-only test (unit/sim test, and e2e spec that casts it and fails on page errors):
- crimson-fire: src/game/fx/crimson-fire-cue.test.ts, src/core/sim/systems/arcade/clash.test.ts; e2e crimson-fire-cue-shot.spec.ts (Lavax primary, errors checked). Droppable.
- curomo-primary (Ice Shock): src/core/sim/systems/melee.test.ts, cc-iced.test.ts; e2e ice-shock-fx.spec.ts and cast-tint.spec.ts (Curomo Digit1, errors checked). Droppable.
- rock-pellet: unit coverage (arcade/hit.test.ts, clash.test.ts) but no e2e spec casts it with a page-error check. Keep.
- strangling-branches: unit coverage (abilities-b.test.ts, melee-hot) but no e2e cast elsewhere. Keep.
- ishimi-blast (slime-blast): unit coverage (ot-venom.test.ts, abilities-order.test.ts) but no e2e cast elsewhere. Keep.

Supers poll: the poll tightening gave no measurable gain on its own (the gap is the dynamic import plus the cast, not the 100-1000 ms back-off). To reach 20% the remaining three cast-only tests (about 24 s) would also have to go, which needs an owner call on losing their only e2e page-error check.
