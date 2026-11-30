---
status: done
added: 2026-11-27
---

# Merge: long-function splits in tools/ci and tools/ (2 branches)

Unmerged finished branches. Neither touches src/core, goldens or shared files. Not duplicates. Next step: merge via merge:queue.

- wt-long-ci3 (0a6dc154, UNQUEUED): tools/ci/nightly-fix-land.ts, split integrateMainLocked into helpers.
- wt-long-ci4 (a6614a7b, queued): tools/ci/pc-job.ts, split renderJob into fetchSourceLines/envSection/samplerSection/renderStartSh.

Note: ci3 is unqueued, add it to queue.md. Both are CI tooling, so merge when no nightly job is mid-run.

Progress (2026-11-28): both commits (0a6dc154, a6614a7b) are already ancestors of main; nothing to merge.
