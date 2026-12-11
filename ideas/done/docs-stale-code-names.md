---
status: done
added: 2026-12-08
sim: no
size: S
---
# docs-stale-code-names

Fix code names in docs that no longer exist: `shortQueueDefault` (TESTING.md; logic is `viaQueue(env, lane)` with the TTE_E2E_VIA_QUEUE opt-outs) and `arcadeEnabled` (PERFORMANCE.md, REPO-MAP.md; only `getUiFlags` / `ARCADE_PREVIEW` remain). Acceptance: `git grep -w` for both returns nothing in docs/.
