---
status: done
added: 2026-11-30
sim: no
size: small
---

# Move ~/claudetmp scripts the coordinator depends on into the repo

Repo rule "Save work back to the repo": `~/claudetmp/` is disposable, but hooks and the coordinator execute scripts from it. Slice 1 covers the merge-queue scripts and the merge-wait hook guard.

## Findings

Only three claudetmp scripts are executed by repo files, hooks or settings: `mq-add.sh`, `mq-runner.sh` (both already superseded in the repo by `tools/ci/mq-add.sh`, `mq-add.ts`, `mq-runner.ts`) and `guard-merge-wait.sh` (called from `.claude/settings.local.json`). About 250 other `*.sh` files in `~/claudetmp` are unreferenced one-off scratch. Venvs, queue, logs, `handoff/` and measurement dirs are runtime data that legitimately live outside the repo. Full table: `.scratch/claudetmp-inventory.md` in the builder worktree.

Slice 1 added `tools/ci/mq-dir.ts` (`TTE_MQ_DIR`), the 0-ahead refusal (exit 69) in `tools/ci/mq-add.sh`, a launcher `tools/ci/mq-runner.sh` and `tools/ci/guard-merge-wait.sh`. Owner action: in `.claude/settings.local.json` change the hook command to `sh /path/to/tamingTheElements/tools/ci/guard-merge-wait.sh`.

## Progress

- DONE slice 1: mq-add.sh, mq-runner.sh, guard-merge-wait.sh in tools/ci, TTE_MQ_DIR.
- Other slices are separate ideas: claudetmp-handoff-dir-in-repo, claudetmp-venv-setup-script, claudetmp-art-helper-scripts, claudetmp-docs-balance-deployment-paths.
