---
status: done
added: 2026-12-13
priority: high
---

# tick-lock: validate the lease pid before kill

## Problem

acquireTickLease accepted any numeric pid from pc-gate.lease, then ran process.kill(-pid, 'SIGKILL'). A corrupt lease with pid 1 and a past deadline would signal every process the user owns; pid 0 hits the tick's own group.

## Fix

Only `Number.isInteger(pid) && pid > 1` is killable; otherwise log "invalid pid" and reclaim without kill. Test in tests/repo/tick-lock.test.ts.
