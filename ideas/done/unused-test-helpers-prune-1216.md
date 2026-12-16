---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Prune unused test helper exports

Scanned every exported name (function, const, type, class, `export {}`) in all non-test `.ts` files under `tests/` (e2e support and helpers, repo helpers, setup, tests/support, visual support) for importers or word matches across tests, src, tools, .github, package.json and config files. Result: none is wholly dead, so nothing was deleted or un-exported. Re-run the scan later; no `*.spec.ts` was touched.
