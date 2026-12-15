---
status: done
added: 2026-12-15
priority: medium
---

# Unit tests for merge-queue-ideas

tools/ci/merge-queue-ideas.ts (split from merge-queue-pure.ts) had no direct test. Added tests/repo/merge-queue-ideas.test.ts covering
isIdeasOnly, mergeIdeaSides, hasConflictMarkers, CONFLICT_MARKER_GREP, resolveIdeasRebase, doneTwinMessage and ideaNotMovedMessage.
Altering the status-forcing and link-prefix logic makes 3 tests fail. No source change; no bug found.
