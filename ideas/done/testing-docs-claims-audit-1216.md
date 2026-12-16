---
title: Testing and CI docs claims audit (1216)
status: done
added: 2026-12-16
sim: no
priority: low
---
Audited docs/TESTING.md, docs/OPTIMISTIC-CI.md, docs/BRANCHING.md against the repo.

Checked: every pnpm script named exists in package.json; every backticked file name resolves in git ls-files (misses are runtime outputs under tte-gate/, out/, .claude queue files); constants match code (TEST_TIMEOUT_MS 240 s, LOAD_SKIP_FACTOR 4, SUPERSEDE_PENDING_MS 30 min, RUNNING_CANCEL_MS 45 min, STALE_PENDING_MS 60 min, HEARTBEAT_MIN 4 h, AHEAD warn 150/breach 200, MAX_SPECS 20, pool max 20, claim TTL 6 h, STARVED_MAX 2, push-deadline 1200 s/5400 s, pc-gate 300 s, redmain 600 s, detect 300 s, reuse 12 h, stale queued 3 h, budgetSec 4800, last-green 6 h, push-slot 48 h, slo.json rows); cadence times (23:00, 02:00, 05:00, Sunday 10:00, retry 11:30) match tools/ci/nightly-install.ts.

Fixed: OPTIMISTIC-CI.md merge:queue usage line listed `--cleanup` as a flag and omitted `--keep-worktree` and `--allow-stale`; now matches tools/ci/merge-queue.ts. Earlier audits had left the rest accurate.
