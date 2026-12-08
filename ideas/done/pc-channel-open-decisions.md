---
status: done
added: 2026-11-30
size: S
sim: no
---
# PC-to-Mac channel: open decisions

Parent plan: `.scratch/pc-to-mac-comms-plan.md` sections 5 and 6. Members: pc-run-record, pc-run-ledger, pc-gate-writes-run-record, nightly-writes-run-record, pc-gate-notify-file-line, pc-runs-unseen-ack, pc-channel-overdue, pc-gate-regate-after-fix, nightly-fix-takes-gate-reds, plus the scope edits in pc-gate-red-to-fix-brief and nightly-push-blocked-by-gate-freeze.

## Decisions
1. D1 Ack to the PC: Mac-only ack (recommended, `seenAt` in the ledger) versus carrying `ackedThrough` in the next submit's meta.json. Default taken: Mac-only.
2. D2 Push block: nightly-push blocks only on an open gate red NOT classified flaky (redClass), so a flaky red cannot stall the night. Default taken: flaky exempt.
3. R Tick-only collection: launchd `dev.tte.pc-gate-tick` is uninstalled (OPTIMISTIC-CI.md L121), so collection and the overdue alarm only run when the coordinator session ticks or someone runs coord:show. Reinstalling the tick is the owner's call (banners).

## Answers (coordinator, 2026-11-30)
- D1: Mac-only ack (`seenAt` in the ledger); already built as `pc-run-ledger unseen --ack`.
- D2: flaky reds exempt; nightly push blocks only on an open gate red not classified flaky.
- R: keep tick-only collection for now (coordinator tick and coord:show run `pc:gate tick`); reinstalling launchd `dev.tte.pc-gate-tick` is a separate idea, filed as `pc-gate-tick-launchd-reinstall`.

## Slice order (shared files)
pc-gate.ts: pc-gate-hourly-cadence, pc-gate-retire-hourly-fast, pc-gate-writes-run-record one at a time. coord-state.ts: pc-runs-unseen-ack then pc-channel-overdue. pc-gate-logic.ts: pc-gate-freeze-first-red then pc-gate-regate-after-fix. Others are independent.

## Acceptance
Owner or coordinator records a one-line answer per decision here; no code.

## Findings
Plan section 6 "Decisions/risks" D1, D2, R.
