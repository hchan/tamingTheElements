---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of win-quotes, world-tour-map-model, hero-abilities, help-hero-moves, ability-lessons

15 one-line mutations applied by hand (perl/sed), only the sibling test run, then reverted by `git checkout -- <file>`. 5 survivors got a case in src/ui/screens/screens-3-mutation-probes.test.ts that goes red with the mutation. ability-lessons had no survivors. No real bugs found.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| win-quotes | FNV offset basis 0x811c9dc5 to ...c6 | exact quoteIndex outputs pinned |
| world-tour-map-model | `cleared > 0` to `>= 0` (locked region read partial) | locked region stays locked |
| hero-abilities | capture mark changed; omni word `All round` to `All-round` | both tables pinned exactly |
| help-hero-moves | " Try: " joiner changed | exact joined text and empty-tip/empty-line cases |
