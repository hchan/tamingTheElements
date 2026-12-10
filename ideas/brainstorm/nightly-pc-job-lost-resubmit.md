---
status: idea
added: 2026-12-01
source: nightly-four-nights-no-pass proposal 2
sim: no
size: S
blocked-by: after 02:00 push
priority: medium
---

# Nightly: resubmit once when the PC job is lost and the PC is back

The 12-01 evening rerun died with `PC job lost` (exit 93, PC went down mid-run); nothing consumed `next: resubmit` for the nightly kind, so the night stayed not-run.

## Progress

- DONE slice A: pure decision helper `decideResubmit` in tools/ci/nightly-resubmit.ts (not frozen), tests in tests/repo/nightly-resubmit.test.ts. Rules: lost job only (state not-run and exit 93 or reason "PC job lost", never red or precheck-failed), at most 1 resubmit per night (`priorResubmits`), only with PC probe up, never at or after `deadlineFor(startedAt)` (07:00 night, 22:00 day), every decision returns a `reason` line.
- OPEN slice B (blocked-by: after 02:00 push): wire it into the frozen files.

## Slice B call site (exact, do after 02:00)

In tools/ci/nightly-e2e.ts, `submitRetryOn`, replace the `decidePrecheckRetry` branch's early return so a lost job is handled first. One line after `const prev = readStatus(d.statusDir);`:

```ts
const rs = decideResubmit({ status: prev, probeUp: pcProbeUp(d), priorResubmits: readResubmitCount(d.statusDir, prev), now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0 }); d.out(`nightly: ${rs.reason}\n`); if (rs.resubmit && prev) { bumpResubmitCount(d.statusDir, prev); return submit(d, tierOf(prev)); }
```

`pcProbeUp` wraps the existing `pnpm pc:probe` path (via `d.run`), `readResubmitCount`/`bumpResubmitCount` use a small marker file in `d.statusDir` keyed by the lost run's `startedAt` (the counter must live outside nightly-status.json, which submit overwrites). Add a launchd/collect trigger so submit-retry also runs after a collect that ends `PC job lost` (today it runs only at 00:15 and 01:15). Test: a `submitRetry` with a lost status and a probe-up stub yields a submit; second call yields none.

- DONE slice B (2026-12-10, id nightly-pc-job-lost-resubmit-wire, see ideas/done/nightly-pc-job-lost-resubmit-wire.md): wired into submitRetryOn with `pcProbeUp`, `readResubmitCount`, `bumpResubmitCount` and test. OPEN: launchd/collect trigger after a collect ending `PC job lost`.
- DONE collect trigger (2026-12-10, id nightly-lost-job-collect-resubmit, see ideas/done/nightly-lost-job-collect-resubmit.md): collect() ends with submitRetryOn when the result is a lost job; no launchd change.
