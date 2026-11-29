---
status: idea
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# Idea sweeps skip slugs already done or in progress

Tools that sweep ideas (idea-relink, stale sweep) should skip slugs already in `ideas/done` or `ideas/in-progress`, and require the Progress section to have no "Still open" before moving a file. The 2026-11-29 sweep conflicted on 35 files because it ignored both.
