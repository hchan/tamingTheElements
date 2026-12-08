---
status: done
added: 2026-11-28
---

# flake:hunt always records its result in the flake ledger

Problem: `tools/ci/flake-hunt.ts` merges its run into `tools/ci/flake-ledger.json` only when the router writes a summary. The 84-minute manual flake job of 2026-11-22 produced no summary and fed nothing to the ledger (see [efficiency-2026-11-22](../brainstorm/efficiency-2026-11-22.md), section on the flake job), so the PC time was wasted.

Proposed fix: `flake-hunt.ts` writes its own summary (pass table per spec, runs, budget used) into the ledger on exit, including on a failed or interrupted run, and prints the ledger path it wrote. The router's summary becomes an optional extra source.

Acceptance: a test with a stubbed router that produces no summary still adds one ledger entry per spec in the slice; `pnpm flake:hunt --dry-run` writes nothing; the ledger file gains entries after a real run on the PC.

Shipped: flake-hunt.ts now always merges one ledger entry per spec (router summary preferred, own fallback summary otherwise, also on a failed run) and prints the ledger path.
