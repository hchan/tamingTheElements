---
status: done
added: 2026-12-01
---

# Claim must precede idea move (pool:check exit 13)

Why: builders that move the idea to ideas/done before `pool:check --claim` get exit 13 and no claim.

Fix one of: the wp-implementer brief/agent file says to claim first; or pool:check accepts an idea in ideas/done on the builder's branch.

Files: .claude/agents/wp-implementer.md (or the brief template), or tools/ci/pool-check.ts plus its test.

Acceptance: either the agent text states the order and a repo test pins it, or a pool-check test shows an idea in ideas/done on the branch is accepted (no exit 13).

Size: S.
