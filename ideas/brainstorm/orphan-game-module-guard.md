---
status: idea
added: 2026-12-12
priority: low
blocked-by: sky-dust-orphan-remove
---

# Repo test: no module under src/game or src/ui imported only by tests

- **Files:** tests/repo/no-orphan-game-modules.test.ts
- **Goal:** fail when a non-test module under src/game or src/ui is imported only by tests (relative, `@game/`, `@ui/` and dynamic `import()` from non-test files). Allowlist with a one-line reason each: entry point src/game/app/main.ts, `*kit*`/`*testkit*`/`*test-helpers*`/`defence-view-rig` helpers, and today's dark helpers (hit-tier-label, grab-tip, mode-scaling, cast-lock, cover-line, cancel-window, hidden-mmr, input-history, stun-bar-geometry, daily-best-line). Also fail when an allowlisted module gains a production importer.
- **Acceptance:** green on main after sky-dust-orphan-remove merges; gate:fast green.
