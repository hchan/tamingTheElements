---
status: idea
added: 2026-11-29
---

# gate:commit red: tests/repo/touched-specs.test.ts "has few orphans" (6 > 5)

Goal: main's gate:commit fails with "expected 6 to be less than or equal to 5". Find the 6 orphan specs, map each to a tier or touched-spec entry (or delete if dead), no limit raising.
Files: tests/repo/touched-specs.test.ts, the test-tiers/touched-spec map it reads.
Tests: that test passes; `pnpm gate:fast`.
Acceptance: gate:commit green on main.
