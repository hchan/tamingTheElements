---
status: done
added: 2026-11-27
---

# Merge gap-core test branches (src/core)

Test-only files added under src/core, no sim code or goldens changed. Touches src/core: yes (tests only; core tests are affected-test lane). Shared files: no. Duplicates: none.

- wt-gap-core8 (146b2e62, queued): agent state helpers, AgentRng.load.
- wt-gap-core9 (80d0d8db, queued): net session helpers.
- wt-gap-core10 (48b5a388, queued): arcade AI easyOpening, easyPaceReady, stepX/Y.
- wt-gap-core11 (1627b883, queued): save validate helpers, hasCmd, garrison comparators.
- wt-gap-core12 (03c5f679, queued): elementRelation and id constructors.
- wt-gap-data2 (8ef9ce12, queued): quakeRingSide, SUPER_SPECS, superOf.

Next step: merge via merge:queue (gate:fast after).

What shipped: cherry-picked the six gap-core/gap-data2 test-only commits (7 test files, 43 tests); gap-core8 file renamed to agent-state-rng.test.ts because main already had agent-state.test.ts.
