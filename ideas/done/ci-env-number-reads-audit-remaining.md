---
status: done
priority: low
added: 2026-12-08
---

# tools/ci: remaining lax Number(env[...]) slices

Follow-up of ci-env-number-reads-audit (done: merge-queue-recent.ts MQ_RECENT_MERGES). Re-run `git grep -n "Number(env\[" tools/ci` first.

- DONE slice: pc-probe.ts detailBudgetMs (TTE_PC_PROBE_DETAIL_MS accepts '1e3', '0x10'); already in flight as builder pc-probe-detail-ms-strict.
- DONE slice: cpu-slot-release.ts:16 pid read ('0x1F', '1e3' accepted); already in flight as builder cpu-slot-release-pid-strict.
- DONE slice: widen the guard in tests/repo/ci-lax-number-parse-guard.test.ts to `Number(env[` once both sites above are strict.

## Progress

Verified 2026-12-08 on main (`git grep -nP "Number\(\s*(process\.)?env[\[.]" tools/ci` prints nothing):
- DONE: pc-probe.ts detailBudgetMs is strict (`/^\d+$/`, positive, capped at MAX_PROBE_DETAIL_MS).
- DONE: cpu-slot-release.ts pid read is strict (`/^[0-9]+$/` then safe-integer, positive check).
- DONE: tests/repo/ci-lax-number-parse-guard.test.ts LAX_PATTERNS include `Number(env[` and `Number(env.` forms (with optional `process.`).
