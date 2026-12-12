---
status: idea
blocked-by: open slices touch the frozen merge-queue and gate.ts
added: 2026-11-30
priority: medium
---
# Shared lease primitive for gate locks (re-architecture slice 2)

One lease (name, holder pid, token, heartbeat, hard deadline) in a lock directory, replacing the ad-hoc locks in gate-locks.ts, merge-queue, nightly and cpu-slot.

## Progress

- DONE slice 2a: `tools/ci/lease.ts` plus `tests/repo/lease.test.ts` (acquire by O_EXCL, reclaim by dead pid, stale heartbeat or deadline, token-checked release and heartbeat). Not wired anywhere.
- OPEN slice 2b: integrate into gate-locks.ts, merge-queue, nightly and cpu-slot (one file per builder). Reclaim decisions are only returned through an optional `log` callback; hook it to a real log when wiring.
- DONE slice 2b-1: `pc-gate.ts` tick lock now uses `acquireLease` (30 min hard deadline, reclaim logged through `d.out`); test in `tests/repo/pc-gate.test.ts`.
- DONE slice 2b-2a: `gate-locks.ts` acquireLock/releaseLock now take a `<root>/<name>.lease` (deadline = owner.startedAt + maxAge, pid check = clock.isAlive) and keep the `<name>.lock/owner.json` dir as the Owner mirror callers read; legacy dirs still block until stale. Optional `log` option receives reclaim reasons (callers do not pass it yet). Tests in `tests/repo/gate-locks.test.ts`.
- DONE slice 2b-2b: `nightly-fix-state.ts` acquireLock takes `nightly-fix.lease` via `acquireLease` (12 h hard deadline) and keeps the `nightly-fix.lock` mirror (nightly-diagnose, redmain, nightly-fix.ts rmSync release it); reclaim reasons append to `nightly-fix-lease.log` in the status dir. A lease whose mirror was removed is dropped as an orphan. Tests in `tests/repo/nightly-lock.test.ts`.
- OPEN slice 2b-3: merge-queue, cpu-slot, coord-state, pc-run-ledger, gate.ts wiring (not yet done).
- DONE slice 2b-3 (pc-run-ledger): `upsert`/`ack` in `pc-run-ledger.ts` run under `withLedgerLease` (lease `pc-run-ledger` in `<tte-gate>/locks`, 30 s hard deadline, sync wait up to 10 s then throws); tests in `tests/repo/pc-run-ledger.test.ts`. Still OPEN: merge-queue, cpu-slot, coord-state, gate.ts.
- DONE slice 2b-3 (coord-state): `writeCoord` in `coord-state.ts` runs under `withCoordLease` (lease `coord-state` in `<tte-gate>/locks`, 30 s hard deadline, sync wait up to 10 s then throws, token-checked release, reclaims appended to `coord-state-lease.log`); tests in `tests/repo/coord-state-lease.test.ts`. Still OPEN: merge-queue, cpu-slot, gate.ts.
- DONE slice 2b-cpu-slot: cpu-slot.ts already takes its slots through gate-locks (lease-backed); `acquireSlot` now passes a `reclaimLog` callback as the lock `log`, and main appends reclaim decisions (dead pid, stale heartbeat, deadline) to `cpu-slot-lease.log` in the slot lock root plus stderr. Slot count unchanged. Test in `tests/repo/cpu-slot.test.ts`. Still OPEN: merge-queue, gate.ts.
- CHECKED 2026-12-01 (rearch-lease-system builder): no open 2b slice is available to this builder. The only OPEN ones are merge-queue (frozen until after the 02:00 push) and gate.ts (owned by another builder today). No code changed.
- DONE slice 2b-browser-slot: `tryAcquire`/`release` in `browser-slot.ts` now take a `<dir>.lease` via `acquireLease` (hard deadline owner.startedAt + STALE_AGE_MS), keep the dir + owner.json mirror, and reclaim a stale dir by rename-aside (a fresh lock that slipped in is put back, not deleted); optional `log` arg on `tryAcquire` receives reclaim reasons (callers do not pass it yet). Tests in `tests/repo/browser-slot.test.ts` ("browser-slot lease"). gate.ts has no lock of its own (nothing to wire). Still OPEN: merge-queue (frozen until after the 02:00 push). Also note: idea-claim.ts claims are permanent mkdir claims, not leases.
- DONE slice 2b-3 (gate.ts) 2026-12-11: gate.ts has no lock of its own and no `tools/ci/gate-*.ts` helper takes an ad-hoc one (no mkdir/O_EXCL/wx/pid file; gate-git.ts:100 is a tmp+rename write, gate-overlap.ts only counts live owners). Its only lock path is gate-locks.ts, already lease-backed, so nothing to convert; pinned by `tests/repo/gate-no-adhoc-lock.test.ts`. Only merge-queue (frozen) stays OPEN. Note: `pool:check rearch-lease-system` exits 20 (blocked-by itself) while the OPEN line above names gate.ts.
- DONE slice 2b-3 (cpu-slot): the slot lease clock is now the wait's own `now` (`SLOT_MAX_AGE_MS` 4 h hard deadline, `pidAlive` for dead-pid reclaim); reclaim reasons already reach `cpu-slot-lease.log`. New tests (past-deadline reclaim with a live pid, live holder blocks) in `tests/repo/cpu-slot.test.ts`.
- DONE slice 2b-2a (gate-lock-reclaim-log-callers): `dedupeFast` and `redmain:fix` now pass a `log` to gate-locks so lease reclaim reasons are logged; tests in `tests/repo/gate-fast-dedupe.test.ts` and `tests/repo/redmain-fix.test.ts`. See `ideas/done/gate-lock-reclaim-log-callers.md`.
