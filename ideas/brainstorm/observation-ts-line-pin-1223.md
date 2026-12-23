---
status: idea
added: 2026-12-23
priority: low
---
# observation.ts line count pin

The line count of src/core/agents/observation.ts (530 on 2026-12-23) is pinned in tests/repo/docs-claims-batch-11-1218.test.ts (line 125) and docs/design/archon-magic.md (line 31), so every growth needs a re-pin in both. Consider pinning a ceiling (at most N lines) instead of an exact count.
