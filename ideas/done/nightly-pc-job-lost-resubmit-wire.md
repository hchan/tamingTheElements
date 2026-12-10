---
status: done
added: 2026-12-10
source: nightly-pc-job-lost-resubmit (slice B)
sim: no
size: S
priority: medium
---

# Wire the lost-job resubmit into submit-retry

Slice B of [nightly-pc-job-lost-resubmit](../brainstorm/nightly-pc-job-lost-resubmit.md).

- `submitRetryOn` (tools/ci/nightly-e2e.ts) now calls `decideResubmit` first when the newest status is a lost job (`isJobLost`), prints its `reason`, and on yes bumps the counter and calls `submit(d, tierOf(prev))`. Any other status takes the old precheck-retry path unchanged.
- tools/ci/nightly-resubmit.ts: `pcProbeUp` (synchronous: `Deps.pcProbeUp` override, else `pnpm pc:probe` through `d.run`, exit 0 = up, any throw = down), `readResubmitCount` / `bumpResubmitCount` (marker `nightly-resubmit.json` in `statusDir`, keyed by the lost run's `startedAt`).
- Test: tests/repo/nightly-resubmit-wire.test.ts (PC up: exactly one submit, a second call with the lost row restored: none; PC down: none). With the wiring reverted both tests fail (`expected +0 to be 1`; no `probe is down` line).

## Follow-ups

- Trigger: submit-retry still runs only from launchd at 00:15 and 01:15. A collect that ends `PC job lost` after 01:15 is not retried; add a launchd/collect trigger (out of scope here).
- The probe runs `pnpm pc:probe` without the 60 s cache bypass; fine, but a down PC costs up to the probe budget (90 s timeout set) per submit-retry tick.
