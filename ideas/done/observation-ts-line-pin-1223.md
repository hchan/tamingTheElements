---
status: done
added: 2026-12-23
priority: low
---
# observation.ts line count pin

The line count of src/core/agents/observation.ts (530 on 2026-12-23) is pinned in tests/repo/docs-claims-batch-11-1218.test.ts (line 125) and docs/design/archon-magic.md (line 31), so every growth needs a re-pin in both. Consider pinning a ceiling (at most N lines) instead of an exact count.

## Outcome

observation.ts is now pinned as a ceiling (over 500, under 600 lines) in tests/repo/docs-claims-batch-11-1218.test.ts and docs/design/archon-magic.md, so growth below 600 needs no re-pin. The assertion fails when the ceiling is lowered below the current 534 (checked at 530).
