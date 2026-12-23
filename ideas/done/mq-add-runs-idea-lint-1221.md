---
status: done
added: 2026-12-21
priority: high
size: S
sim: no
class: process
---

# mq-add: run idea:lint and the idea tests on the branch tip before queueing

Five idea-metadata reds tonight (status: brainstorm in brainstorm/, missing added: in done/ and brainstorm/, an e2e spec citing an idea's old in-progress path) each burned a merge slot and two reverted main. mq-add's add-time checks (tools/ci/mq-add-queue-checks.ts) should run idea:lint plus tests/repo/ideas-queue, ideas-done-added and e2e-idea-paths against the branch tip merged with main, and refuse with the failing line. Test: fixture branches for each of the three patterns are refused, a clean one is queued. Built in the new module tools/ci/mq-add-idea-checks.ts, wired from mq-add-guard.ts.

## Outcome

Done: tools/ci/mq-add-idea-checks.ts (idea:lint plus ideas-queue, ideas-done-added, e2e-idea-paths in one vitest call), wired from mq-add-guard.ts `checks`, refusing with exit 78 and the failing line. Test: tests/repo/mq-add-idea-checks.test.ts.
