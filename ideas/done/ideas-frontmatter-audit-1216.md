---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Ideas frontmatter audit (2026-12-16)

Checked: status vs folder (brainstorm/done/epics; `tests/repo/ideas-queue.test.ts` already enforces it, no mismatch), missing `priority:`/`added:` in brainstorm (none), relative markdown links in brainstorm, done and epics (2157 links, 0 broken), backticked `tests|src|tools` paths in done ideas (43 no longer exist: renamed or hypothetical, left as history).

Fixed: added `priority: medium` to 20 epic files that had none; 3 epics still lack it (testing-and-qa, training-mode-and-replays, wow-arena-depth) beyond the 20-item cap.

Not fixed (left, history): about 3300 done ideas lack `priority:` (they predate or skip the 2026-12-08 convention), many lack `sim:`/`added:`.
