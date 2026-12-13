---
status: done
added: 2026-12-02
---
# e2e:durations --sync-src adds new specs

Problem: `corepack pnpm e2e:durations -- --sync-src --write` (tools/ci/e2e-durations.ts) only re-stamps entries already in tools/ci/e2e-durations.json, so a new spec stays missing and 3 builders tonight added entries by hand with guessed seconds.

Proposed fix: --sync-src adds an entry for each tests/e2e/*.spec.ts missing from the file, with tests/srcTests from the source count and sec from a clearly marked default (e.g. the median of existing entries or a constant), and prints each added spec.

Test: unit test with a fixture spec dir under .scratch.
