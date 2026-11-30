---
status: idea
added: 2026-11-30
---
# Shared lease primitive for gate locks (re-architecture slice 2)

One lease (name, holder pid, token, heartbeat, hard deadline) in a lock directory, replacing the ad-hoc locks in gate-locks.ts, merge-queue, nightly and cpu-slot.

## Progress

- DONE slice 2a: `tools/ci/lease.ts` plus `tests/repo/lease.test.ts` (acquire by O_EXCL, reclaim by dead pid, stale heartbeat or deadline, token-checked release and heartbeat). Not wired anywhere.
- OPEN slice 2b: integrate into gate-locks.ts, merge-queue, nightly and cpu-slot (one file per builder). Reclaim decisions are only returned through an optional `log` callback; hook it to a real log when wiring.
