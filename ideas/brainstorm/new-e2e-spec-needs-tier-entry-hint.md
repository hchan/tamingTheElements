---
status: idea
class: process
added: 2026-12-20
priority: medium
---

# Builder brief and check:pc say a new e2e spec needs a test-tiers.json entry

Source: the coordinator, 2026-12-20 tick efficiency lines.

Three branches were reverted (rc=21) because a new tests/e2e spec had no per-file tier in tools/ci/test-tiers.json (2026-12-20). Add the rule to the builder brief template (.claude/agents/wp-implementer.md) and make `check:pc` run tests/repo/test-tiers.test.ts when a tests/e2e spec is added.

files: .claude/agents/wp-implementer.md, tools/ci/check-pc.ts. acceptance: adding an untiered spec fails check:pc locally.
