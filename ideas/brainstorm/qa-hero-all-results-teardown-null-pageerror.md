---
status: idea
added: 2026-11-27
---

# QA: pageerror "Cannot read properties of null (reading 'add' / 'forEach')" when a hero wins the match (flaky, seen with curomo, pax, treenoc, echo, wispera, kindrel)

## Evidence

- Scratch script `.scratch/qa-heroes-1/results.mjs` (Arcade Versus, hero vs fiara, manual stepping, super on a 1 HP foe for two rounds, screenshot after the first KO, then wait for `#arcadeResults`).
- Run with 6 browsers in parallel (loaded Mac): `curomo win`, `kindrel win`, `pax win`, `treenoc win` logged both `PAGEERR Cannot read properties of null (reading 'add')` and `... (reading 'forEach')`; `echo win` logged only `add`; `wispera win` only `forEach`.
- Same script run one browser at a time (fiara, echo, curomo, kindrel): no page errors, results screen shows (`.scratch/qa-heroes-1/curomo-win-results.png`).
- So it is timing dependent, probably a teardown race (a scene or view destroyed while a frame still runs, or a screenshot and rAF during the scene switch). Not hero specific as far as measured.

## Suspected cause

Not located within the budget. Candidates: the match-end scene teardown paths that call `.add` on a group or container already destroyed, and a `forEach` over a nulled list. `git grep -n "\.add(" src/game/scenes` around the match-end hand-off is where to start. Note `tests/e2e/victory-still.spec.ts` asserts `collectErrors` is empty on the same flow, so it passes when not loaded.

## Severity

Minor (flaky, no visible effect on the results screen).
