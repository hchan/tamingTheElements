---
status: idea
added: 2026-11-30
---
# Shared lease primitive for gate locks (re-architecture slice 2)

One lease (name, holder pid, token, heartbeat, hard deadline) in a lock directory, replacing the ad-hoc locks in gate-locks.ts, merge-queue, nightly and cpu-slot.

## Progress

- DONE slice 2a: `tools/ci/lease.ts` plus `tests/repo/lease.test.ts` (acquire by O_EXCL, reclaim by dead pid, stale heartbeat or deadline, token-checked release and heartbeat). Not wired anywhere.
- OPEN slice 2b: integrate into gate-locks.ts, merge-queue, nightly and cpu-slot (one file per builder). Reclaim decisions are only returned through an optional `log` callback; hook it to a real log when wiring.
- DONE slice 2b-1: `pc-gate.ts` tick lock now uses `acquireLease` (30 min hard deadline, reclaim logged through `d.out`); test in `tests/repo/pc-gate.test.ts`.
- DONE slice 2b-2a: `gate-locks.ts` acquireLock/releaseLock now take a `<root>/<name>.lease` (deadline = owner.startedAt + maxAge, pid check = clock.isAlive) and keep the `<name>.lock/owner.json` dir as the Owner mirror callers read; legacy dirs still block until stale. Optional `log` option receives reclaim reasons (callers do not pass it yet). Tests in `tests/repo/gate-locks.test.ts`.
- OPEN slice 2b-2b: nightly-fix-state (lock file read by nightly-diagnose, redmain-fix, nightly-fix). One file per builder.
