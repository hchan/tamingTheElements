---
status: done
added: 2026-11-30
---

# pool:check honours blocked-by and unmerged deps

Problem: `pool:check --next` and `--claim` hand out ideas whose blocked-by is still open or which depend on an unmerged branch. Two builders launched on 2026-11-30 found only a blocker.

Acceptance:
- --next and --claim skip an idea whose blocked-by names an open idea.
- They also skip an idea depending on a branch not yet merged to main.
- Tests cover both; the skip reason is printed.
