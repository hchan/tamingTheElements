---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of world-tour-map-model, titles, garrison-model, daily-result-row and results-title

33 one-line mutations applied by hand (perl), only the sibling test run, then reverted by `git checkout -- <file>`. 5 survivors got a case in src/ui/ui-helpers-2-mutation-probes.test.ts (and a `.dom.test.ts` for the DOM one) that goes red with the mutation. No real bugs found; results-title had no survivors.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| titles | nextRatingStep `rating < at` to `<=` | 1600 gives Gale Rider at 1700 |
| world-tour-map-model | `won \|\| !next ? 0` to `won ? 0` | stage past the path gives null next, 0 to boss |
| garrison-model | `chapter <= 2` to `< 2` | chapter 2 single, chapter 3 toggles |
| garrison-model | portal message `selectedCount >= 3` to `>= 2` | two selected gives need-three message |
| daily-result-row | empty note hidden (`note === ''`) | empty note still renders |
