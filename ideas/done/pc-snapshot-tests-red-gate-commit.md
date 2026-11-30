---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# tests/repo/pc-snapshot.test.ts fails in the nightly gate:commit precheck

The nightly push is blocked: `gate:commit` precheck at 8057dd3 fails five `planSource` tests in `tests/repo/pc-snapshot.test.ts` (bundle a second clone can verify, unpushed commits reachable, bundle over cap, ignored paths, unsafe ids), then `git push -q origin main` errors. Run the file on current main, find the cause (git config in the sandbox, worktree layout, many worktrees, or a real bug), fix it with the test or the tool, no skipping.

Shipped: pc-snapshot tool and test now strip ambient GIT_DIR/GIT_INDEX_FILE/GIT_WORK_TREE etc. (exported by hooks or wrappers running the gate), which sent every git call to the wrong index. Reproduced with GIT_INDEX_FILE set; file passes with and without it.

Shipped: pc-snapshot tool and test now strip ambient GIT_DIR/GIT_INDEX_FILE/GIT_WORK_TREE etc. (exported by hooks or wrappers running the gate), which sent every git call to the wrong index. Reproduced with GIT_INDEX_FILE set; file passes with and without it.
