---
status: done
added: 2026-12-01
sim: no | size: S
---

# Batch rebase and merge of held branches

Problem: the coordinator merged about 30 stale held branches with an ad-hoc shell loop: for each branch, `git -C <worktree> rebase main` (abort and skip on conflict, resume that builder), then `merge:queue <branch> "<last commit subject>"`, stopping on a non-conflict failure. The loop is untested and lives only in shell history.

Shape: `merge:queue --batch <branch...>`, or preferably a separate wrapper `tools/ci/merge-batch.ts`, because merge-queue* files are frozen until after the 02:00 push. It reports merged / conflict / failed per branch.

Test: fixture repos (clean branch, conflicting branch, branch whose merge step fails) asserting the per-branch report and that a non-conflict failure stops the batch.
