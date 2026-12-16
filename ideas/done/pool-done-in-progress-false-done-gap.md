---
status: done
added: 2026-12-15
sim: no
priority: medium
---
# pool-done-in-progress-false-done-gap

branchIsFalseDone now falls back to `main:ideas/in-progress/<slug>.md` when brainstorm has no file, so an in-progress idea gets the duplicate/stale checks; the common path stays one git call.
