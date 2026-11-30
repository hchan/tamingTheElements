---
status: done
added: 2026-11-30
---

# Nightly gate env leaked a blanket pushurl into the gate's temp repos (follows the done nightly-precheck-git-env-pollution)

## Problem

The 01:00 nightly clean-push second chance ran `gate:commit` on the last green full-run commit 396f450 (2070 commits behind main, older than the
test-side `GIT_*` strip of 2026-11-29, 75385d876). It failed 31 tests in 10 files (worktree-prune `recent-reflog`, pc-snapshot, a
`git push -q origin main` fixture error) that pass by hand on current main. Cause: `noPushEnv` exports `GIT_CONFIG_COUNT/KEY_0/VALUE_0`
(`remote.origin.pushurl=disabled:`) to the whole gate, so every fixture repo a test creates inherits it and its own `git push origin main`
fails; an old tree has no setup file that strips it, and the nightly job cannot patch a tree it only checks out.

## Fix

`noPushEnv(env, originUrl?)` now blocks only pushes to the real origin (`url.<blocked>.pushInsteadOf = <real origin url>`), the same scheme as
tests/setup/git-env.ts; the blanket pushurl stays only as the fallback when the URL is unknown. The three gate:commit sites (nightly-e2e precheck,
nightly-push, nightly-fix-attempt verify loop) pass `originUrl(git remote get-url origin)`. Repo-selecting `GIT_*` vars were already dropped by
`noPushEnv`.

## Test

tests/repo/nightly-push-env-scope.test.ts: real git; a push to the real origin fails, a fixture repo's push to its own origin succeeds, a bogus
`GIT_DIR` in the parent env never reaches the child. Fails without the change (the fixture push is blocked by the blanket pushurl).

## Follow-up

The second-chance gate on a 2070-commit-old tree is itself questionable (it tests code the push will not contain); consider gating the tip being
pushed instead.
