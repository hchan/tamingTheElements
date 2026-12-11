---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split tests/repo/pool-check.test.ts

Files: tests/repo/pool-check.test.ts and tests/repo/pool-check-done-next.test.ts. Test-only.

tests/repo/pool-check.test.ts was 499 lines (limit 500). Split by describe group into two files, both under 300 lines, with the executed
test count (vitest, it.each expanded) unchanged.

Result: 46 tests before, 46 after (pool-check.test.ts 286 lines: claims, args, pacing, battery, sim hold; pool-check-done-next.test.ts
254 lines: done reasons, --next, shippedReason, blockers). No shared helper file was needed (the fixture helpers are 8 lines, duplicated).
