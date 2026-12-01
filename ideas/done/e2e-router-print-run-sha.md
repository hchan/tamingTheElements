---
status: done
added: 2026-12-01
sim: no
size: S
---

# E2E router prints the sha the job ran

The `e2e ran on:` line from `tools/ci/e2e-route.ts` names the machine but not the commit that ran. A builder report showed the PC ran `fdce782` while the builder's commit was `b9b8891`, so a pre-edit run looked like proof of the fix.

Print the sha the job actually ran next to the sha requested, and flag a mismatch (warning line, and an `sha mismatch` marker the builder result can copy).

Test: router output contains both shas, and a mismatch is flagged. Related done ideas: e2e-failure-detail-report, builder-rerun-red-on-main-same-job.
