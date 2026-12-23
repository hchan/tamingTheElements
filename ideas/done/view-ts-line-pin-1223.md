---
status: done
added: 2026-12-23
priority: low
size: S
sim: no
class: chore
---
# view.ts line count pin

src/core/sim/view.ts is pinned at exactly 507 lines in tests/repo/docs-claims-batch-11-1218.test.ts and docs/design/archon-magic.md (line 31), so every growth needs a re-pin in both. Pin a ceiling (over 500, under 600) as was done for observation.ts (observation-ts-line-pin-1223).

## Outcome

view.ts is now pinned as a ceiling (over 500, under 600 lines) in tests/repo/docs-claims-batch-11-1218.test.ts and docs/design/archon-magic.md. The assertion fails when the ceiling is lowered below the current 507 (checked at 500).
