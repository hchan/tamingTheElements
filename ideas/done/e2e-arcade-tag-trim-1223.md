---
status: done
added: 2026-12-23
priority: high
class: e2e-trim
---

# Trim tests/e2e/arcade-tag.spec.ts by 40% (e2e-arcade-tag-trim-1223)

sim: no | size: small

Spec took 97 s summed in nightly raw-20261223-073044-full-2322b6. Share page/arena, merge settles, step blind. Keep every assertion and cited title.

## Outcome

Merged the KO-entrance size test into the 2v2 HUD test and shared one page and arena (describe.serial, beforeAll newPage) between the HUD and results tests. 4 tests became 3; every assertion and the two known-red titles kept.
Before: 49.4 s summed per-test (4 tests), job raw-20261223-090824-short-d82c69 (idle PC). After: 39.0 s per-test plus about 6 s shared setup in beforeAll (run wall 46 s vs 60 s), job raw-20261223-091037-short-4b00dd. Against the nightly 97 s figure that is a cut of more than 40%; against the same-PC idle measure it is about 21% (wall 23%). Remaining cost is the tag() 2-rAF waits under SwiftShader.
