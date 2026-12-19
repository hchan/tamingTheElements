---
status: idea
added: 2026-12-18
priority: low
---
# Requeue rc=8 stale branches

Branches rc=8 (base more than 100 commits behind main) need `git merge main` in their worktree, then a requeue through `merge:queue`.

Known rc=8 short ids: adafacf1, a2778ab4, ad9eb9fd, affe1366, aace11df, aa39c5bd, a8aa9c0e, ad7a7781, a0510ee5, a6026309, a1c9ef24.

## Acceptance

- Each branch has main merged in, passes `gate:fast`, and is requeued, or is dropped with a one-line reason.
