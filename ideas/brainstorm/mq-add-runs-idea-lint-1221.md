---
status: idea
added: 2026-12-21
priority: high
size: S
sim: no
class: process
blocked-by: mq-add-queue-checks branch (tools/ci/mq-add-queue-checks.ts not on main)
---

# mq-add: run idea:lint and the idea tests on the branch tip before queueing

Five idea-metadata reds tonight (status: brainstorm in brainstorm/, missing added: in done/ and brainstorm/, an e2e spec citing an idea's old in-progress path) each burned a merge slot and two reverted main. mq-add's add-time checks (tools/ci/mq-add-queue-checks.ts) should run idea:lint plus tests/repo/ideas-queue, ideas-done-added and e2e-idea-paths against the branch tip merged with main, and refuse with the failing line. Test: fixture branches for each of the three patterns are refused, a clean one is queued. Blocked-by: the queued mq-add-queue-checks branch merging first.
