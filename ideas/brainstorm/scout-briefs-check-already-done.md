---
status: idea
priority: low
added: 2026-12-09
---

# Scouts and red-fix briefs check "already done" first

Two builders on 2026-12-09 launched on briefs whose goal was already on main: e2e-red-inbox-row-title (the `titles` field and summary display were committed earlier) and arcade-tag-picker-red-fix (fixed by a28556fb4 before the builder started). Smooth-movement was in the same state (fixed by c8a9e5633). Each cost a launch and a PC e2e run for no change.

Change: scout prompts require an `already-done-check:` line per brief (the `git log -S<symbol>` and `git grep <symbol> tests/ ideas/done` run and its result), and a red-fix brief starts with `git log --oneline <last-green-sha>..main -- <spec>` ("touched since" commits). Where a commit already touched the spec, the coordinator verifies the spec on current main before launching a builder.
