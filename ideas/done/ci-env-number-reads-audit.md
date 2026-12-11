---
status: done
priority: low
added: 2026-12-08
---

# tools/ci: audit lax Number(env[...]) reads and widen the guard

`tests/repo/ci-lax-number-parse-guard.test.ts` (merged as ci-lax-number-parse-guard) only matches `Number(argv[`, `Number(process.env`, `parseInt(process.env` and the browser-slot E2E_PORT call.
Other reads of the form `Number(env[...])` are unflagged. `git grep -n "Number(env\[" tools/ci` lists: browser-slot.ts:218 (TTE_BROWSER_SLOTS), browser-slot.ts:245 (E2E_PORT), cpu-slot-release.ts:16, cpu-slot.ts:270 (TTE_CPU_LOAD_CAP), merge-queue-recent.ts:16 (MQ_RECENT_MERGES), pc-probe.ts:69 (TTE_PC_PROBE_DETAIL_MS), pc-probe.ts:379 (TTE_PC_PROBE_TTL_SEC).
Idea: audit each site (empty string, hex, "1e3", trailing junk all coerce silently), fix real bugs with a strict `/^\d+$/` check, then widen the guard pattern to `Number(env[` and add the sites to its allowlist only where the read is already strict.
Re-run the `git grep` first; the list may have changed (pc-gate.ts had none at filing time).

## Progress
- DONE slice: merge-queue-recent.ts recentMergeCount now digits-only (`/^\d{1,6}$/`); test in tests/repo/merge-queue-recent-tests.test.ts (fails without the fix).
- MOVED slice (see ci-env-number-reads-audit-remaining): pc-probe.ts detailBudgetMs (`Number(env['TTE_PC_PROBE_DETAIL_MS'])` accepts '1e3', '0x10') -> strict digits check.
- MOVED slice (see ci-env-number-reads-audit-remaining): cpu-slot-release.ts:16 pid read (`Number(env[SLOT_ENV.pid])`; '' is 0 and rejected, but '0x1F'/'1e3' accepted) -> strict digits check.
- MOVED slice (see ci-env-number-reads-audit-remaining): widen guard pattern in tests/repo/ci-lax-number-parse-guard.test.ts to `Number(env[` once the two sites above are strict (browser-slot.ts, cpu-slot.ts no longer match in the current grep; re-run it).
