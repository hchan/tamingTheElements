---
status: idea
added: 2026-12-17
priority: low
---

# Builder brief: idea move in the same commit as the tests

Goal: briefSkeleton in tools/ci/pool-launch.ts tells builders to commit the move of the idea file to ideas/done/ in the same commit as the tests.
Why: a builder left the move uncommitted and the merge would have failed with rc=19 (related, done: builder-brief-idea-move-commit, which fixed wp-implementer.md only).
Acceptance: the briefSkeleton text has the line and a test pins it. Risk row (tools/ci): needs a PC gate.
