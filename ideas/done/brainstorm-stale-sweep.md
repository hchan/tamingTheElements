---
status: done
added: 2026-11-29
sim: no
size: S
---

# Brainstorm stale sweep

About 131 brainstorm slugs have a merge on main. Move only fully finished ideas (every acceptance item shipped, no open follow-up text) to `ideas/done/` with `git mv` and a one-line `Done: <merge sha>` note; leave partial ones in brainstorm. Epic links to moved files are repointed (the ideas-queue test checks them). Stale brainstorm duplicates of files already in done are removed.
