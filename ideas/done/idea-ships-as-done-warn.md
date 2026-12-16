---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Warn when a shipped idea stays in brainstorm

`merge:queue` now prints `merge:queue: note: ideas/brainstorm/<slug>.md ships with its work; move it to ideas/done` when a branch adds that brainstorm file, its subject ends `(<slug>)` and the diff also changes non-ideas files. Warn-only: no refusal, no exit-code change (`tools/ci/merge-queue-idea-note.ts`, one call site in `merge-queue.ts`). Complements idea-ships-as-done-guard, whose subject check cannot see such commits.
