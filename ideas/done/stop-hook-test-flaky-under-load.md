---
status: done
priority: low
added: 2026-12-09
---

# stop-agent-pool-hook.test.ts failed 22 tests in a whole-repo run at load about 36

One builder saw 22 failures in `tests/repo/stop-agent-pool-hook.test.ts` at load about 36 (the file passes alone, 32 of 32); another saw one failure, "ESCALATE appends the stuck state to the newest handoff file". Suspected cause: the hook's fixed `perl alarm` time bound makes slow tsx start-up read as "not at cap". Builder stop-hook-test-load-proof (2026-12-09) is making the test hermetic; any fix that has to live in the hook itself (coordinator-owned, .claude/hooks) is recorded in that idea's report.

Closed 2026-12-10 (owner: "less is more"): removed tests/repo/coord-state.test.ts, red-notices.test.ts and stop-agent-pool-hook.test.ts; they failed under load in whole-repo runs.
