---
status: done
added: 2026-12-01
source: nightly-four-nights-no-pass proposal 2
sim: no
size: S
priority: medium
---

# Nightly: resubmit once when the PC job is lost and the PC is back

The 12-01 evening rerun died with `PC job lost` (exit 93, PC went down mid-run); nothing consumed `next: resubmit` for the nightly kind, so the night stayed not-run.

## Progress

- DONE slice A: pure decision helper `decideResubmit` in tools/ci/nightly-resubmit.ts (not frozen), tests in tests/repo/nightly-resubmit.test.ts. Rules: lost job only (state not-run and exit 93 or reason "PC job lost", never red or precheck-failed), at most 1 resubmit per night (`priorResubmits`), only with PC probe up, never at or after `deadlineFor(startedAt)` (07:00 night, 22:00 day), every decision returns a `reason` line.
- DONE slice B (2026-12-10, id nightly-pc-job-lost-resubmit-wire, see ideas/done/nightly-pc-job-lost-resubmit-wire.md): wired into submitRetryOn with `pcProbeUp`, `readResubmitCount`, `bumpResubmitCount` and test.
- DONE collect trigger (2026-12-10, id nightly-lost-job-collect-resubmit, see ideas/done/nightly-lost-job-collect-resubmit.md): collect() ends with submitRetryOn when the result is a lost job; no launchd change.
