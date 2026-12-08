---
status: done
added: 2026-11-30
---

# cpu-slot fallback must not read as a gate pass

Evidence 2026-11-30: five builders reported `gate:commit` exit 0 that printed "NOT a full gate:commit: cpu-fallback pass only", even with TTE_CPU_LOAD_WAIT=1, because tools/ci/cpu-slot.ts waited only about 3 min at high load and then ran targeted checks. Fix: builder-worktree gate:commit waits 25 min (CPU_BUILDER_LOAD_WAIT_MS) before any fallback; with TTE_REQUIRE_FULL_GATE=1 (merge:queue, builder briefs) a passing fallback exits 77 (GATE_CPU_FALLBACK_NOT_FULL in tools/ci/mq-rc.ts); docs/TESTING.md bullet.
