---
title: Stop hook quiet when nothing is launchable
status: done
priority: high
sim: no
size: S
added: 2026-12-17
---

The pool Stop hook ordered "launch N builders" on every turn end while `pool:check --next` printed `none` (43 identical blocks on 2026-12-16, each turn costing up to 5 hook messages). The hook cannot run `--next` itself (about 25 s against a 10 s budget).

## Done 2026-12-17
- `pool:check --next` writes `<lock root>/next-cache.json` (`tools/ci/pool-next-cache.ts`): launchable count plus time.
- `.claude/hooks/stop-agent-pool.sh` reads it with sed. Fresh (under `TTE_POOL_NEXT_FRESH_MIN`, default 20 min) with launchable 0: block once per distinct state (builder count and cache time), then stay silent.
- Test `tests/repo/stop-hook-none-quiet.test.ts` (2 of 5 fail without the hook change).
