---
status: idea
priority: low
added: 2026-12-08
---

# tools/ci: remaining lax Number(env[...]) slices

Follow-up of ci-env-number-reads-audit (done: merge-queue-recent.ts MQ_RECENT_MERGES). Re-run `git grep -n "Number(env\[" tools/ci` first.

- OPEN slice: pc-probe.ts detailBudgetMs (TTE_PC_PROBE_DETAIL_MS accepts '1e3', '0x10'); already in flight as builder pc-probe-detail-ms-strict.
- OPEN slice: cpu-slot-release.ts:16 pid read ('0x1F', '1e3' accepted); already in flight as builder cpu-slot-release-pid-strict.
- OPEN slice: widen the guard in tests/repo/ci-lax-number-parse-guard.test.ts to `Number(env[` once both sites above are strict.
