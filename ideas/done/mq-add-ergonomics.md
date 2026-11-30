---
status: done
added: 2026-11-29
sim: no | size: S | blocked-by: none
---

# merge:queue add helper in the repo

The coordinator uses `~/claudetmp/mq-add.sh` to add a row to the merge queue. Move an equivalent into repo tools (`tools/ci/`) and make it: print its exit code (rc); release the pool claim automatically once the merge lands; reject paths under `.scratch/` in the file list. Add a test for the `.scratch/` rejection and the claim release.

Progress (2026-11-29): shipped `tools/ci/mq-add.ts` (`pnpm exec tsx tools/ci/mq-add.ts <branch> "<subject>" [--slug s] [--files a,b]`): prints `queued <branch>` and `rc <n>`, refuses `.scratch/` paths (rc 2), releases the pool claim via `pnpm pool:check --release <slug>` on rc 0. Test: tests/repo/mq-add.test.ts.
