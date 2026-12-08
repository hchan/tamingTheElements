---
status: done
added: 2026-11-28
---

# Report stale in-progress ideas and in-progress/brainstorm duplicates

Ideas whose builder died stay in `ideas/in-progress/` forever, and some slugs exist in both in-progress and brainstorm (for example `nightly-red-self-heal`). Add a read-only `tools/ci/ideas-stale.ts` that lists in-progress ideas with no commit touching them for 6+ hours (`git log -1 --format=%ct -- <file>`) and slugs present in both folders, exits 0, and with `--apply` (default off) moves stale ones back to brainstorm with `git mv`. Pure functions, unit tested.

Shipped: 2026-11-28, `tools/ci/ideas-stale.ts` (run `corepack pnpm exec tsx tools/ci/ideas-stale.ts [--apply]`; no package.json script, shared-risk file), test `tests/repo/ideas-stale.test.ts`.
