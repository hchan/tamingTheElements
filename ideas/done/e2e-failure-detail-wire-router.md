---
status: done
size: S
added: 2026-11-30
---
# Wire renderFailureSummary into the e2e router and nightly status

`renderFailureSummary`/`failuresFromJson` (tools/ci/e2e-report.ts) exist but only report.md uses the new detail. Print the summary at the end of a failed router run (tools/ci/e2e-route.ts or its remote/lanes helper) and into the nightly "Do next" lines (nightly-e2e.ts) and the pc-gate stored status for e2e stages. Test: pure call with a fixture JSON. Owner 2026-11-30: permanent. No src/core. No laptop gates; PC via the router only.
