---
date: 2026-12-22
report: "`TTE_E2E_FLOOR_FULL=1 pnpm e2e -- <spec>` ran the default case set"
cause: "The router sent no caller env to the PC job, and the server deduped the identical tree into the earlier job (idea [e2e-route-env-passthrough-1222](../../ideas/done/e2e-route-env-passthrough-1222.md))"
test: "`tests/repo/e2e-route-env-passthrough.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
