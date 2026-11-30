---
status: done
size: S
sim: no
added: 2026-11-30
---

# cpu-slot exit 13 unsettled top-level await

A builder worktree gets exit 13 (unsettled top-level await) at `tools/ci/cpu-slot.ts:236` on every wrapper run while other worktrees pass. The cpu-slot fix branch is investigating the cause; this idea tracks the regression test once it is known.

**Acceptance:** a test proves the cpu-slot wrapper process always settles (no wait that is only an unref'd handle), and fails against the pre-fix code.
