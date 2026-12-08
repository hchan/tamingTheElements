---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
---

# builders-file-needs-checking

**Goal:** Builders file their "needs checking" items as idea files themselves.

**Why:** Follow-ups left only in reports wait for the coordinator filing pass and are sometimes lost.

**Acceptance:** Builder template tells them to add ideas/brainstorm files in their own worktree commit; a test pins the template text.

**What shipped:** `.claude/agents/wp-implementer.md` step 8 tells builders to file each follow-up as an `ideas/brainstorm/` file in their worktree (the coordinator commits it with the WP, since builders never commit); pinned by `tests/repo/builders-file-needs-checking.test.ts`.
