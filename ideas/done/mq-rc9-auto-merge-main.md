---
status: done
added: 2026-12-17
priority: medium
---
# merge queue rc=9 self-heals a branch cut before a test file existed

Goal: when merge:queue exits 9 (deletes test files) and every deleted path exists on main and the branch never touched it, mq-runner runs git merge main in the branch worktree, restores those files from main, re-checks, and requeues once. Why: rc=9 recurred three times on 2026-12-17 and each needed a manual merge. Test: tests/repo case with a stub deleted-file list. Files: tools/ci/mq-runner.ts, tools/ci/merge-queue*.ts.

Result (2026-12-17): fixed on main by 9ad5de4d9, pinned by tests/repo/mq-auto-merge-main.test.ts
