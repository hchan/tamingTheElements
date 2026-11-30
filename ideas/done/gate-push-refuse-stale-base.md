---
status: done
added: 2026-11-30
---
# gate:push refuses a stale base

Gap: `runPush` in tools/ci/gate.ts calls `runCommit` directly, so `gate:push` skipped the stale-base refusal that `gate:fast` and `gate:commit` apply (tools/ci/gate-stale-base.ts).
Fix: refuse a base more than 20 commits behind main with exit 9 (`TTE_GATE_ALLOW_STALE=1` warns); reuse the helper; extend tests/repo/gate-stale-base.test.ts.
