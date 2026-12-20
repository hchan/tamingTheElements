---
status: done
class: process
added: 2026-12-20
priority: medium
---

# Builder brief and check:pc say a new e2e spec needs a test-tiers.json entry

Source: the coordinator, 2026-12-20 tick efficiency lines.

Three branches were reverted (rc=21) because a new tests/e2e spec had no per-file tier in tools/ci/test-tiers.json (2026-12-20). Add the rule to the builder brief template (.claude/agents/wp-implementer.md) and make `check:pc` run tests/repo/test-tiers.test.ts when a tests/e2e spec is added.

files: .claude/agents/wp-implementer.md, tools/ci/check-pc.ts. acceptance: adding an untiered spec fails check:pc locally.

## Outcome

`buildCheckCommand` (tools/ci/check-pc.ts) now adds `vitest run --project repo tests/repo/test-tiers.test.ts` when a changed path is a tests/e2e/*.spec.ts or tests/repo/*.test.ts, so an untiered spec fails check:pc. Test: tests/repo/check-pc.test.ts "runs test-tiers.test.ts when a new e2e spec or repo test changed, not otherwise". The builder procedure (step 6) already tells builders to register new specs in test-tiers.
