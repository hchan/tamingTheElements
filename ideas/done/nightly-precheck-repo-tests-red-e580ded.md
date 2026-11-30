---
status: done
added: 2026-11-30
sim: no
size: S
---

# Nightly precheck repo tests red at e580ded

Cause (measured): the 22:59 precheck ran `gate:commit` with ambient `GIT_*` variables (GIT_DIR, GIT_INDEX_FILE, ...) in the environment. The worktree-prune fixtures and pc-snapshot `planSource` then ran git against the live repo, including a real `git push -q origin main`. Fixed after that run by 75385d876 (23:29, `tests/setup/clean-git-env.ts`, `cleanGitEnv`, `tests/repo/git-env-isolation.test.ts`). On current main the whole `--project repo` run passes (339 files, 6852 tests, 139 s). No further change needed; if the nightly is red again at a sha containing 75385d876, reopen with the new log.
