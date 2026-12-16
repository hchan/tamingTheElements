---
status: done
added: 2026-12-16
priority: medium
sim: no
---

# Mutation probe of remaining game fx helper tests

Method: one hand mutation per run on a pure module, run only its sibling test (`--project core`), expect red, `git checkout --`
the mutation away. 24 mutations over 3 modules (cover-line, flash-gate, cutin-gate); 7 survived. New cases live in
`src/game/fx/views-rest-mutation-probes.test.ts`; every one fails with its mutation applied (verified).

| Module | Mutation | Before | Test added |
| --- | --- | --- | --- |
| cover-line | `p >= hi` to `p > hi` (parallel on far edge) | green | edge-parallel segments do not cross |
| cover-line | `tMin >= tMax` to `>` (corner graze) | green | corner graze does not cross |
| cover-line | y axis uses `r.w` for height | green | tall and wide rect cases |
| cover-line | `p <= lo` to `<`, swap `a > b`, `tMax = 2` | red | none |
| flash-gate | `tick >= prev` to `>` (same tick) | green | same-tick second flash refused |
| flash-gate | `< GAP` to `<=`, no `set` | red | none |
| flash-gate | drop `prev !== undefined` | green | none (equivalent: `tick >= undefined` is false) |
| cutin-gate | fade-in uses 180 ms length | green | alpha at 60 ms and 120 ms |
| cutin-gate | fade-out uses 120 ms length | green | alpha 90 and 150 ms before end |
| cutin-gate | slide linear not quadratic | green | dx at 30 ms both sides |
| cutin-gate | dev flag `&&` to `\|\|`, undefined hero, url slash, side, reduced, front, flip | red | none |
