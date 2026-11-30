---
status: done
added: 2026-11-30
---
# OPTIMISTIC-CI doc: full pool:check exit-code table

Goal: docs/OPTIMISTIC-CI.md lists only pool:check exits 10, 11, 12 and says "10 builders"; tools/ci/pool-check.ts also returns 13 to 19. Document all codes, fix the builder count (15), and pin it with tests/repo/optimistic-ci-doc-exit-codes.test.ts.

Files: docs/OPTIMISTIC-CI.md, tests/repo/optimistic-ci-doc-exit-codes.test.ts.
