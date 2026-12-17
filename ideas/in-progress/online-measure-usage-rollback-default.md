---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# online:measure usage line: stale rollback default, missing --no-catch-up

docs/ONLINE-MEASURE.md shows `[--rollback 6]` (default is now ROLLBACK_WINDOW, 8) and omits `--no-catch-up`, which the CLI header in tools/online-measure.ts lists.

Acceptance: the doc usage flag list equals the CLI header's; `--rollback 6` is gone; tests/repo/online-measure-profiles-doc.test.ts pins both.
