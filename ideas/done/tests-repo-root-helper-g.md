---
status: done
sim: no
size: S
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part g)

gate-fallbacks, tracked-write-guard and risk-paths define their own repo root via resolve(dirname, '../..'). Import `repoRoot` from helpers/repo-root instead.
