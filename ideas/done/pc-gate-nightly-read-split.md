---
status: done
added: 2026-12-10
priority: medium
---

# pc-gate nightly read split

Moved `NightlyIo`, `realNightlyIo`, `NIGHTLY_CORRUPT_MAX_AGE_MS`, `readNightlyFile`, `readNightlyStart` and `readNightly` from `tools/ci/pc-gate.ts` into `tools/ci/pc-gate-nightly.ts`; `pc-gate.ts` re-exports the public names. No behaviour change; `pc-gate.ts` 767 to 719 lines. Slice of [split-pc-gate-ts](../brainstorm/split-pc-gate-ts.md).
