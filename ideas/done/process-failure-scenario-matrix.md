---
status: done
added: 2026-11-30
---

# Process failure scenario matrix

Local no-network test `tests/repo/process-scenarios.test.ts` driving the pure decision modules of the optimistic-CI process with fakes: PC down with a pending job, stale pending job supersede, red over 90 min freeze, night NOT PUSHED diagnose mapping, merge-queue conflict rc, fallback gate label vs TTE_REQUIRE_FULL_GATE. No production code; gaps go to `process-scenario-gaps.md`.
