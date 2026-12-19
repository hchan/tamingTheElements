---
status: done
added: 2026-12-17
priority: high
size: M
sim: no
---

# merge:queue runs the tests/repo project after a merge

Four cross-test reds (splits, moved ideas, doc tables) landed on main on 2026-12-17 because the cheap check only ran typecheck,
depcruise, eslint and a few named ratchets. After a green cheap check, when the merged diff touches `tests/`, `docs/`, `ideas/`,
`tools/ci` or `src/**/*.test.ts`, `merge:queue` now runs `vitest run --project repo --reporter=json`. If it fails, the same project
runs on the pre-merge parent (baseline only when needed); failing tests absent from the baseline reset main and exit **21**
(`EXIT_NEW_REPO_RED`). Reds that also fail on the parent (environmental) are warn-only.

Pure logic (`repoTestsShouldRun`, `failedRepoTests`, `newRepoReds`) is in tools/ci/merge-queue-repo-guard.ts; tests in
tests/repo/merge-queue-repo-guard.test.ts; documented in docs/OPTIMISTIC-CI.md and the header of tools/ci/merge-queue.ts.
`~/claudetmp/mq-add.sh` is unchanged.

Closed 2026-12-19: shipped in 370265648
