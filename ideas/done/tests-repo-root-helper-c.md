---
status: done
added: 2026-12-08
---

# tests/repo shared repoRoot helper (part c)

10 tests in tests/repo with `const ROOT = fileURLToPath(new URL('../..', import.meta.url));` now import `repoRoot as ROOT` from helpers/repo-root.
Skipped: tick-prompt, coord-tick, exit-code-docs-sync, pool-check-exit-propagation. The old ROOT ended with a trailing slash and they concatenate (`ROOT + p`, `${ROOT}package.json`); repoRoot has none. Follow-up: switch them to join(ROOT, p).
