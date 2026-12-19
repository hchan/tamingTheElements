---
status: done
added: 2026-12-17
priority: low
---

# ARCHITECTURE.md claims pinned by a repo test

Checked docs/ARCHITECTURE.md against the repo: dependency-cruiser rule names, backticked paths, core entries and the lazy-index prefetch in main.ts, vite chunk claims, layer rules. No drift found; `tests/repo/architecture-doc-claims.test.ts` now pins them.
