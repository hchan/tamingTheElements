---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split nightly-fix-pure test

tests/repo/nightly-fix-pure.test.ts is 452 lines (limit 500). Split by describe group into two files, second named nightly-fix-pure-prompt.test.ts. Test only; frozen tools/ci files untouched. Acceptance: both under 300 lines, vitest passes, same `it` count.

## Findings

it count before: 115 (vitest, it.each expanded); after: 115 (two files, 257 + 200 lines).
