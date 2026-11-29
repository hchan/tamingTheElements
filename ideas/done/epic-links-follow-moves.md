---
status: done
added: 2026-11-29
---

# Idea-move tool should rewrite epic links

When an idea moves between `ideas/brainstorm`, `ideas/in-progress` and `ideas/done`, links to it in `ideas/epics/*.md` keep the old folder and `tests/repo/ideas-queue.test.ts` goes red ("every epic member link points at an existing idea"). Make the idea-move tool also rewrite `../<old-folder>/<slug>.md` to the new folder in every epic file, with a test that fails without it.
