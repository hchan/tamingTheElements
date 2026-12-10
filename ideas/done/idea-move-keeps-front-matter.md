---
status: done
added: 2026-12-07
sim: no
size: S
---

# idea:move keeps front matter valid

`tools/ci/idea-move.ts` now rewrites `status:` to the target folder (done, in-progress, idea) and adds a minimal front matter block (status, added, sim: no, size: S) when the file has none. Before, moves left `ideas/done/nightly-not-pushed-2026-12-07.md` without front matter and a done file with `status: idea`, which turned `tests/repo/ideas-queue.test.ts` red on the PC gate.

Test: `tests/repo/idea-move-keeps-front-matter.test.ts`.
