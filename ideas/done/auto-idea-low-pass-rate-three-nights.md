---
status: done
added: 2026-11-28
---

# Auto-file an idea when a spec's pass rate stays under 90% for 3 nights

Problem: a spec that fails on about one run in five can pass or fail on any given night, so nobody notices it is chronically unreliable until it blocks a push. Today the flake data is only read when someone runs `pnpm flake:ledger` by hand.

Proposed fix: after each nightly collect, the ledger job checks each spec's pass rate over its last 3 nights. A spec under 90% on all 3 gets one idea file in `ideas/brainstorm/` named `flaky-<spec-slug>.md` (status idea, the pass table, the link to `docs/TESTING.md`). The job never files a second idea for a spec that already has an open file.

Acceptance: a fixture ledger with one spec at 85% for 3 nights creates one idea file; the same spec on a fourth night creates no duplicate; a spec at 95% creates nothing; `tests/repo/ideas-queue.test.ts` stays green for the new file.

What shipped: `tools/ci/flake-idea.ts` keeps a per-night history (`tools/ci/flake-nights.json`, written by `flake-ledger.ts merge`) and files `ideas/brainstorm/flaky-<spec-slug>.md` after 3 nights under 90
What shipped: `tools/ci/flake-idea.ts` keeps a per-night history (`tools/ci/flake-nights.json`, written by `flake-ledger.ts merge`) and files `ideas/brainstorm/flaky-<spec-slug>.md` after 3 nights under 90 percent, never twice; test `tests/repo/flake-idea.test.ts`.
