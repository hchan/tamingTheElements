---
status: done
added: 2026-12-01
---

# T8 D2: push picks agree across sources

`pushLastGreen` (second-chance pick) and the side-branch pick in `pushCleanNight` (`lastPushableRun`) now go through `comparePicks`
(tools/ci/nightly-push-source.ts): the pick runs on the legacy nightly-history lines and on the ledger-derived lines (`e2eLines`). Same kind
and sha: proceed as before. Different: nothing is pushed; the push status has `pushed:false`, blocker
`push source disagree: legacy <kind> <sha7> vs ledger <kind> <sha7>` and `readSource`. Ledger unavailable: the legacy pick plus
`unavailableLine`. `TTE_PUSH_READ_LEGACY=1`: exactly the old read. Tests: tests/repo/nightly-push-pick-compare.test.ts.
