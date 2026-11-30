---
status: done
added: 2026-11-30
---
# repo-test-reds-worktree-prune-pc-snapshot

The nightly precheck `gate:commit` at e580ded failed `tests/repo/worktree-prune.test.ts` (about 15 tests) and `tests/repo/pc-snapshot.test.ts > planSource > rejects unsafe ids` (`git push -q origin main`).

## Findings

- Both pass on current main (d74d4603b): 32 of 32 tests in the two files.
- Cause was stale: e580ded predates `tests/setup/git-env.ts` (75385d876, 0357ebc60: strip ambient GIT_* and GIT_CONFIG_*, no user/system config, real-origin push blocked) and 44eafac2b (nightly gate push block scoped to the real origin URL; the old blanket `remote.origin.pushurl` leaked into fixture repos, so fixture pushes and worktree-prune fixtures failed).
- The "young worktree" theory is not the cause: the fixtures already backdate with `age()` (72 h) and pass.
- No code change needed. Guards that cover it: `tests/repo/git-env-isolation.test.ts`, `tests/repo/nightly-push-env-scope.test.ts`.

## Progress

- DONE slice: verified both stale on main, no fix required.
