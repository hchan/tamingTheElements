---
status: done
added: 2026-11-30
---

# pool:check: done verdict comes from the idea file, not a merge subject

`pool:check <slug>` returned exit 10 when only a merge commit subject named the slug while the idea was still open in ideas/brainstorm or ideas/in-progress (ring-plate-water-slow-revise, wraith-veiled-echo-shot, lobby-11, haze).

Fix in tools/ci/pool-check.ts: while an open idea file exists on main, `slugDoneReason` and `doneReason` ignore merge subjects and title matches; done comes from ideas/done/<slug>.md on main, a queued unmerged branch (queuedDoneReason), a done status or a probe. With no open idea file, a merge subject still counts. `--next` keeps the "merged but idea not moved to done" line as a note.

Files: `tools/ci/pool-check.ts`, `tests/repo/pool-check.test.ts`
