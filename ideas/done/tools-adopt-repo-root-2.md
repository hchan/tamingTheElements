---
status: done
sim: no
size: S
added: 2026-12-08
---

# Adopt tools/repo-root.ts in five more tools

integrate.ts (splash-gen), e2e-nightly-set, e2e-red-queue, redmain-fix and fallbacks-selftest still derive the repo root locally; use `repoRoot` where the path is identical.
