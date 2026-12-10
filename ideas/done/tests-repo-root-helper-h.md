---
status: done
sim: no
size: S
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part h)

nightly-sim-gate-placement, docs-fact-basenames and gate-git-dirty-paths-stamp define their own repo root. Import `repoRoot` from helpers/repo-root instead, keeping the local name.
