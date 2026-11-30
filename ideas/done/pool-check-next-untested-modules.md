---
status: done
added: 2026-11-30
sim: no
size: S
---

# pool-check-next-untested-modules

Surface src/game, src/ui and tools/ci files that no test imports (follow test-kit imports; pose-layer was a false gap via pose-layer-test-kit) as S candidates in `pool:check --next`, so scouts are not needed for test briefs. Test: fixture tree.

Done: shipped, merge 886aa35bc (pool-check-next-untested-modules).
