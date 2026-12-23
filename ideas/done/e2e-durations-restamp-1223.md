---
status: done
added: 2026-12-23
priority: medium
---
# Restamp e2e-durations.json from the 12-23 full run

tools/ci/e2e-durations.json still says `source: raw-20261221-060009-full-6a0274`, so most of the day's trims are missing (a11y-features 34->20 s, app-flow 15->5 s, arcade-audio 18->8 s). Restamp the rows of the specs the newest full nightly executed, with `pnpm e2e:durations -- --from <nightly-results.json>` (no `--full`, so rows for specs it did not run stay).

Acceptance: the file's source and sha name the newest full run, the rows of executed specs match it, tests/repo/e2e-durations-*.test.ts pass.

## Outcome
Superseded, no file change: main already carries the restamp from the newest completed full run, `raw-20261223-141947-full-68fff0` (sha 1692962), landed as 23e2ebb3b (e2e-durations-refresh-1223). Regenerating on fresh main from that run is a no-op and no newer full run exists, so tools/ci/e2e-durations.json is untouched (the earlier branch restamp conflicted for that reason). Pinned by tests/repo/e2e-durations-sync.test.ts and tests/repo/e2e-durations-stale.test.ts.
