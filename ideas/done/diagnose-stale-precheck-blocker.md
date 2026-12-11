---
status: done
priority: low
added: 2026-12-08
---
# nightly:diagnose marks a stale precheck blocker

Goal: when ~/.config/tte/claude-env mtime is later than the status finishedAt, the `precheck:` blocker line says it is stale and to re-run pnpm nightly:claude-check.
