---
status: done
priority: low
added: 2026-12-19
---

# Magic AI "Easy never casts" test is not vacuous

Source: M7b in [archon-magic-review-minors-1219.md](../brainstorm/archon-magic-review-minors-1219.md). Test-only: the test in `src/core/agents/scripted-ai/arcade-magic-ai.test.ts` asserts Normal casts and Easy does not on the same state.

## Outcome

Test renamed and rewritten: on one curomo state, `elementalSensible(AI_NORMAL)` is true and `AI_EASY` is false. Proof it is not vacuous: with the `level === AI_EASY` check temporarily removed in `arcade-ai.ts`, the test failed (expected true to be false); reverted. No production change.
