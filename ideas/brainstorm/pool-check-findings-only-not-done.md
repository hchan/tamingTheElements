---
status: idea
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# pool:check counts findings-only merges as done

`tools/ci/pool-check.ts` treats any main merge whose subject contains the slug as done (exit 10), even for "recorded findings only, idea still in brainstorm" merges. The coordinator then has to pass `--force` to relaunch the real work.

Fix: a merge that only records findings (the idea file is still in `ideas/brainstorm/` and no other file changed, or the subject says findings) does not count as done. Add a test in the pool-check tests that fails without the change: a findings-only merge for a slug must not give exit 10, a real merge still does.
