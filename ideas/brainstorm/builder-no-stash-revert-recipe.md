---
status: idea
added: 2026-12-01
sim: no | size: small | blocked-by: none
---

# Builders should revert with git checkout main -- <file>, not git stash

Builders still use `git stash` to show a test failing without the change; the stash stack is shared across worktrees and unsafe.
Fix: briefs and the wp-implementer agent prescribe `git checkout main -- <file>`, run the test, then restore the file.
A repo test could grep the builder docs for that recipe and for the absence of bare `git stash`.
