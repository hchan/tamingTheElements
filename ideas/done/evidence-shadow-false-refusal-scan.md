---
status: done
added: 2026-12-08
priority: low
---

# Evidence shadow false-refusal scan (slice 1 of rearch-evidence-and-single-pusher, 5h gate)

Read-only `tools/ci/evidence-shadow-scan.ts`: scans the nightly collect log for `evidence (shadow): would refuse` lines and the shadow ledger (`evidence-shadow-report.ts` reader), prints refusals per night and how many of those nights actually pushed (false refusals). Evidence for deciding slice 5h (binding verdict). No change to merge-queue*, nightly-push* or pusher.ts.
