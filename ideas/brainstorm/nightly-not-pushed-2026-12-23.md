---
status: idea
added: 2026-12-23
sim: no
size: S
priority: high
---

# Night 2026-12-23 NOT PUSHED: gate:commit red on load-induced test timeouts

The 02:00/05:00 push job ran `gate:commit --full --force` on 52f2ba7 at 04:02 on the Mac: lint 1526 s, test 2253 s, 4 tests in 3 files failed with
"Test timed out in 240000ms" (src/core/agents/scripted-ai/index.test.ts:62, src/core/sim/systems/arcade/super-timing.test.ts:55, one more not
kept in the log tail). Mac load1 was up to about 129 from builder sim runs. Hypothesis: load, not a code bug. Verify, then add a narrow guard in
tools/ci: a gate red that is only "Test timed out" at high load1 is labelled "load-induced timeout" and retried once.
