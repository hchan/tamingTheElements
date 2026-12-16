---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Hand-mutation probe of load-list, fake-clock, seeded-random, sheet-frames and native-facing

15 one-line mutations applied by hand (perl), only the sibling tests run, then reverted by `git checkout -- <file>`. 6 survivors got a case in src/game/assets/assets-mutation-probes.test.ts or src/testing/legacy/legacy-helpers-mutation-probes.test.ts that goes red with the mutation. No real bugs found; native-facing had no survivors.

| Module | Mutation (first run green) | Test added |
|---|---|---|
| load-list | dedupe only for image kind | duplicate sound ids collapse to one entry |
| fake-clock | tie order `<=` to `<` | timer fires before frame hook on a tie |
| fake-clock | setInterval clamp `max(1, ms)` to `max(2, ms)` | 0 ms interval fires 5 times in 4 ms |
| fake-clock | setTimeout clamp `max(0, ms)` to `max(1, ms)` | 0 ms timeout fires on advance(0) |
| seeded-random | warm-up discards 15 to 16 | first two draws for seed 1 pinned |
| sheet-frames | victory ms 225 to 226 | FRAME_TIMING pinned |
