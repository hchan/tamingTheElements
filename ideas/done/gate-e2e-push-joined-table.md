---
status: done
added: 2026-12-01
---

# One table per commit: gate, e2e, pushed; record e2e ranOn

## Problem

"Why was / wasn't this commit pushed" needed three files read by hand: the PC-run ledger, nightly-history.jsonl and the push/fix status. Nightly history and status rows also had an empty `ranOn`, so the e2e runs table showed machine `?` for every night.

## Proposed fix

`pnpm pipeline:table [--n 24] [--json]` (tools/ci/commit-pipeline.ts, read-only): one row per sha seen in the ledger or nightly history, newest first, with PC gate verdict (Mac shown only when machine is mac), nightly state and failed/flaky counts, pushed (ancestor of origin/main), behind main, and the first blocker of the newest push or fix status that names the sha. Footer: origin/main sha and age, newest push status line. Skill `/list-table-of-commit-pipeline`.

`ranOn` is `pc` (NIGHTLY_HOST in tools/ci/nightly-status.ts) for pending statuses and for finished statuses whose router line was empty. A not-run status stays empty on purpose: it never reached a host.

## Test

tests/repo/commit-pipeline.test.ts (union, join, footer, replace-by-later-run) and a ranOn case in tests/repo/nightly-status.test.ts.
