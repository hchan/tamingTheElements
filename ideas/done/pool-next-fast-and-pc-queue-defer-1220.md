---
status: done
added: 2026-12-20
priority: medium
---

# pool:check --next: 60 s output cache and PC-queue deferral

`pnpm pool:check --next` took 45.1 s cold (measured, `time`, 2026-12-20) and a second call in the same tick repeated all of it.

Done in this slice (tools/ci/pool-next-fast.ts, tests/repo/pool-next-fast.test.ts):

- The full output and exit code are cached 60 s in the main checkout's gitignored `.scratch/pool-next-output-cache.json` (key: argv, worktree, main and HEAD shas; `TTE_POOL_NEXT_NO_CACHE=1` bypasses, `TTE_POOL_NEXT_CACHE_FILE` overrides the path). A hit took 1.5 s wall (pnpm start included).
- Extra line `pc-queue: N deep` (sum of the router probe's `queued` lanes; `unknown` without a fresh probe). With N > 5 a brief whose first gate command is check:pc prints `<slug>: defer (PC queue N>5)` and is not launchable.

Open: the 5 threshold is an estimate; the lane that matters for check:pc is `unit` only, which the total over-counts.

## Outcome

Built: pool:check --next result cache (off under VITEST) and PC-queue deferral in tools/ci/pool-next-fast.ts; test tests/repo/pool-next-fast.test.ts.
