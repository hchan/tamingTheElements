---
status: done
class: balance
added: 2026-12-24
priority: high
sim: yes
---

# Retune Gale magic cost to 1000, one orb (dark)

## Problem

With `withMagic` on, 2v2 balance fails its rule: Lavax +6.2 pp, Treenoc -5.4 pp against magic off (limit 5.0 pp, 64 seeds). In a small probe air heroes almost stopped casting Gale (Vortigal: 12 casts with magic off, 0 with it on, 4 with the cost at 1000), likely because Cleanse (1000) keeps the pool too low for a 2000 cast. The link to the win rates is inferred, not yet measured.

## Proposed fix

`MAGIC_SPELLS[Gale]` cost 2000 -> 1000, lock stays 1750 (src/core/data/arcade-magic.ts); the HUD mirror `elementalOrbs(4)` becomes 1. Dark data: no SIM_VERSION bump, no golden or baseline re-record.

## Test

`src/core/sim/systems/arcade/magic-spells.test.ts` (Cyclonius casts Gale from exactly 1000; Gale pinned to cost 1000, lock 1750; both fail on the old 2000).

## Progress

- DONE slice: data, HUD orb count, tests and docs.
- DONE slice: measured 2v2 and 1v1 with magic on against off, GO on 2026-12-25 (`ideas/done/magic-measure-golive-1224.md`).

## Outcome

Shipped dark with Gale at one orb. With the Cleanse fix the 2v2 rule passes on the average of two seed bases (Lavax +3.7 pp, Treenoc -2.7 pp).
Test: `src/core/sim/systems/arcade/magic-spells.test.ts`.
