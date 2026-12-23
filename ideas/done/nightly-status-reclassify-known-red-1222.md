---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# nightly:status and the push evidence re-match failures against the current known-red.json

Measured 2026-12-22: on-demand full e2e on 4607d32 had 1 new red (arcade-defence.spec.ts:173); after a green solo rerun it was recorded in tools/ci/known-red.json, yet `nightly:status` still said "1 not recorded as known-red" and `push:main` said "would refuse: e2e-full: verdict red". Classification was frozen at collect time.

## Outcome
Done. `reclassifyStatus` (tools/ci/nightly-status.ts, applied by `readStatus(dir, known)` in `nightly:status`) and `readEvidenceReclassified` (tools/ci/evidence-reclassify.ts, used by pusher.ts and push-deadline.ts) re-match stored failures against the current known-red.json at read time; stored files are untouched. Test: tests/repo/nightly-reclassify-known-red.test.ts.
