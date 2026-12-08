---
status: done
added: 2026-11-30
sim: no | size: small | blocked-by: none
---

# Nightly precheck red at e580ded (pc-snapshot, worktree-prune): already fixed, no new change

Diagnosis: the precheck ran at 2026-11-29 22:59 MST (06:00 UTC start, e580ded). The fix for exactly this failure,
9c79117ca (nightly-precheck-git-env-red: strip ambient GIT_* from test fixtures plus a push guard), merged at 23:37, after
that run, and is on main. The `git push -q origin main` in the log was the fixture's push, sent to the real repo by an ambient
GIT_DIR/GIT_INDEX_FILE; the fixture origin is a bare repo under `.scratch/snap-*`, so with clean env no real push is possible.

Evidence on main b95748ab7: both files, 3 runs each with GIT_DIR=/nonexistent and GIT_INDEX_FILE=/nonexistent set: 32/32 pass.
Next nightly precheck is the confirmation. No source change made.
