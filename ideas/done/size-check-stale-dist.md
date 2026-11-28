---
status: done
added: 2026-11-28
---

# size:check should rebuild first or warn when dist/ is stale

`size:check` is structural only since the byte budgets were removed (2026-11-28) and reads whatever is in `dist/`. If `dist/` predates the current sources it can pass or fail on old output. Make it run the build first, or compare `dist/` mtime against the newest source file and warn (or fail) when stale.

Shipped: size:check now prints a warning when dist/index.html is older than the newest file in src/ (tools/ci/size-check.ts staleDistWarning, tested in tests/repo/size-check.test.ts); it stays warn-only.
