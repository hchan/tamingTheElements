---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of input and ui helpers, round 2

One perl mutation per run, only the module's sibling test run (non-zero count checked), reverted by `git checkout -- <file>`. 34 mutations
over local-two, key-map, titles, world-tour-map-model, pick-model and garrison-model; 13 survived as non-equivalent and are now pinned in
`src/game/input/input-ui-2-mutation-probes.test.ts` (each red with its mutation, green without). Judged equivalent: titles `chapter < 0`
(TITLES[-1] is undefined anyway), world-tour-map-model `Math.max(0, ...)` and `won || !next` (next never exceeds last; a won tour has no current step),
pick-model `!s.mine` in the swap search (isMine already refused). Not covered: garrison-model rowView space-to-hyphen (no verified two-word character id).

| module | mutation that survived | test added |
|---|---|---|
| local-two | fallback ignores an unbound action; compact hint = full hint; hint keeps unbound actions | clash keeps slot5 empty; compact vs full hint; no key, no hint |
| key-map | benchHeal not Arcade-only; Assist key inverted; snagCommand slot 1 | Arcade-only bench heal; Assist bound/off; snagCommand table |
| titles | `rating <= at` in nextRatingStep | threshold case |
| pick-model | no max(0) on size; no clamp on rng; removeAt negative index | one combined case |
| garrison-model | chapter 2 not single select; empty hero list not rejected | chapter 2 toggle; unknown ids give null |

No real bugs found.
