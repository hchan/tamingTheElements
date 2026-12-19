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

## Result (coordinator, 2026-12-19)

- aab83716 lands inside worktree-agent-a2be23baba56f573f (wait-until-detector-source-fixes-1218), which merged main and this branch.
- Dropped (not requeued): adafacf1, a2778ab4, ad9eb9fd, affe1366, aace11df, aa39c5bd, a8aa9c0e, ad7a7781, a0510ee5, a6026309, a1c9ef24, a5895519. Each is 1-3 commits of doc-claim or test-strengthening edits, 666-960 commits behind main, and every `git merge main` conflicted in the very files they touch, so main has since rewritten those facts. Re-pinning them by hand costs more than they add in the wrap-up month. Branches are left in place (not deleted).
