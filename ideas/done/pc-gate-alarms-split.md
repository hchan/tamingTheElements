---
status: done
added: 2026-12-10
sim: no
size: S
priority: medium
---

# Split pc-gate alarms and status store out of pc-gate.ts

Done 2026-12-10. `emitNotices`, `emitMissedAlarm`, `missedUnknownLine`, `emitSloBreaches`, `emitStalledAlarms` moved to `tools/ci/pc-gate-alarms.ts`;
`StoredStatus`, `statusFile`, `historyFile`, `readStored`, `writeStored`, `errText` moved to `tools/ci/pc-gate-store.ts`. pc-gate.ts re-exports the moved names (no behaviour change)
and is 567 lines. The alarms module imports `Deps` as a type only; `tests/repo/pc-gate-alarms-no-cycle.test.ts` pins that.
