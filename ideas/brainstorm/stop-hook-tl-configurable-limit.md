---
status: idea
priority: low
added: 2026-12-09
---

# Stop hook: per-call timeout limit for `tl` is hard-coded to 5 s

Found by the stop-hook-test-load-proof builder (2026-12-09): the hook wraps each `tsx` call in `perl alarm 5`; a cold `tsx` start can outlast that at load about 36 and the hook then reads "not at cap" or "disk unknown". The test now uses a hermetic stub, but the hook itself still misreads under load. Option: `TTE_POOL_HOOK_TL_S` env (default 5) read by the hook. The hook is under `.claude/hooks` (coordinator-owned), so a builder must not edit it.
