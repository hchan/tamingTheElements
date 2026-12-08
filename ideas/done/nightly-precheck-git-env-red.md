---
status: done
added: 2026-11-30
---

# Nightly precheck gate:commit red: worktree-prune and pc-snapshot tests

nightly:status (precheck at e580ded, gate:commit FAIL, test step 446 s): every `tests/repo/worktree-prune.test.ts` fixture
(~15 tests) fails with boolean assertions, and `tests/repo/pc-snapshot.test.ts > planSource > rejects unsafe ids` fails with
`Command failed: git push -q origin main`. Both files pass (32/32) when run alone on main by hand, so the gate environment differs
(ambient GIT_* env from the nightly/hook process, or load/timeouts). A test must never run a push against the real origin.
Goal: reproduce under the nightly environment (`env -i`-like with GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE set, as git hooks and
nightly jobs do), strip ambient GIT_* in the fixtures (see 4f2deba5c for the pc-snapshot pattern), add a test that fails
without the fix, and confirm no test pushes to the real origin.

Merged: 9c79117ca (Merge test git env isolation and push guard (nightly-precheck-git-env-red))
