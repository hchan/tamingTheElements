---
status: done
added: 2026-11-30
sim: no
---

# merge:queue refuses an idea file whose slug is already in ideas/done

Main went red on `tests/repo/ideas-no-done-twin.test.ts` after seven idea files were filed into `ideas/brainstorm/` while same-slug files already sat in `ideas/done/`. The test only fires after the merge.

Fix: `merge:queue` refuses (exit 18, `EXIT_DONE_TWIN`) a branch whose diff adds `ideas/brainstorm/<slug>.md` or `ideas/in-progress/<slug>.md` when `ideas/done/<slug>.md` exists on main or is added by the same branch. It prints the slugs and a hint. Pure `doneTwinMessage` in `tools/ci/merge-queue-pure.ts`, thin caller in `merge-queue.ts`.
