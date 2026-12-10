---
status: idea
added: 2026-11-30
sim: no
size: S
blocked-by: after 02:00 push (merge-queue files are off limits before then)
priority: medium
---
# Ideas union merge re-adds edited lines
mergeIdeaSides (tools/ci/merge-queue-pure.ts) appends each non-blank "theirs" line that "ours" lacks, so a line one side edited (link repoint) comes back as a duplicate on every union merge; hourly-pc-gate-and-e2e-comms.md reached 50 copies.
Fix: drop a theirs-only line when ours has a line that differs only in markdown link targets (or a line with the same text before the first link); unit test in tests/repo/merge-queue-rebase-ideas-conflicts.test.ts.
Then add tests/repo guard: no idea file repeats a non-table line longer than 60 chars 3+ times.
- DONE slice: guard test
- OPEN slice: mergeIdeaSides link-target fix (tools/ci/merge-queue-pure.ts, frozen)
