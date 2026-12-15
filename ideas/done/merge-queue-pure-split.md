---
status: done
added: 2026-12-15
priority: medium
---

# merge-queue-pure.ts split

tools/ci/merge-queue-pure.ts was 610 lines. The ideas/ helper group (isIdeasOnly, mergeIdeaSides, conflict markers, resolveIdeasRebase, doneTwinMessage, ideaNotMovedMessage) moved to tools/ci/merge-queue-ideas.ts and is re-exported from merge-queue-pure.ts, so no caller or test import changes. The original is now under 500 lines.
