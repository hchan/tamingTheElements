---
status: done
priority: low
added: 2026-12-08
---

# pc:probe TTL env is parsed strictly

`TTE_PC_PROBE_TTL_SEC` was `Number(env ?? 60)` with a finite check: '1e6' kept an "up" verdict about 11 days, blank or negative disabled the cache.
Fix: exported pure `probeTtlSec(env)` in tools/ci/pc-probe.ts: digits only, clamped to 3600, else 60. Test: tests/repo/pc-probe-ttl-env.test.ts.
