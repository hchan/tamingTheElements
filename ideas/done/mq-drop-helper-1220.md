---
status: done
added: 2026-12-20
priority: medium
class: process
---

# mq-drop helper and a pinned drop policy for the merge-queue runner

The runner already drops every red row on its first failure; `keepsRow` keeps only rc 6, 13 and 17. Make that policy explicit and add a manual drop.

## Goal
1. `dropsRow(rc)` (inverse of `keepsRow`) and `removeBranchRows(raw, branch)` in `tools/ci/mq-runner-pure.ts`; `mq-runner.ts` calls `dropsRow`; header comment fixed; the `mq: <branch> rc=N` log line unchanged.
2. `tools/ci/mq-drop.ts` + `mq-drop.sh <branch>`: removes every row for the branch through `rewriteQueue`, logs `mq: drop <branch> (manual, N rows)`, prints `dropped N`; unknown flags or extra args exit 2 with usage.
3. Docs: docs/REPO-MAP.md merge-queue bullet, mq-add.sh header, docs/PROCESS-FLOW.md.

## Acceptance
- tests/repo/mq-runner-drop-policy.test.ts and tests/repo/mq-drop.test.ts green; mq-runner, argv ratchet, repo-map, claudetmp-scripts tests stay green; check:pc green.

## Progress
- 2026-12-20: filed; building. pool:check claim exit 11 (docs/REPO-MAP.md held by archon-spells-dead-code-retire-1220), the archon branch then merged, the claim was re-taken (exit 0) and the REPO-MAP bullet added.

## Outcome

Shipped: merge 3abe257ca (tools/ci/mq-drop.sh).
