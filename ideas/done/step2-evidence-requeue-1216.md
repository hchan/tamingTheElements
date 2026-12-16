---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Requeue the step2 evidence note

The branch `online-result-play-again-destroy-pageerror-step2-evidence` (669846887) only appends an Attempt section to
`ideas/brainstorm/online-result-play-again-destroy-pageerror-step2-evidence.md` (the PC e2e repeat never started). `merge:queue` refused it with
rc=19 (`EXIT_IDEA_NOT_MOVED`, tools/ci/merge-queue.ts): the merge subject's `(<slug>)` WP id named a slug whose idea file is still in
`ideas/brainstorm/` on the branch tip. That idea must stay in brainstorm (the work is not done), so the note was cherry-picked here under a
different queue slug whose idea is in `ideas/done/`. Outcome: the Attempt note lands on main, the original idea stays in brainstorm.
