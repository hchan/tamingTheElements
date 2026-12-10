---
status: done
added: 2026-12-10
priority: high
---

# Fix red main: lint errors and e2e-durations gaps

Main was red at a6cfe62 (PC gate freeze). Lint: braces on void arrow shorthands in `src/core/board/board.test.ts`, optional chain in `src/ui/screens/about.dom.test.ts`, non-null assertions in `src/ui/screens/hero-panel.dom.test.ts`. Tests: `tools/ci/e2e-durations.json` lacked 11 new specs, so `tests/repo/touched-specs.test.ts` failed.

## Shipped

Fixed the lint errors and ran `pnpm e2e:durations -- --sync-src --write`, which added the 11 specs as estimates (see [e2e-durations-sync-adds-new-specs](e2e-durations-sync-adds-new-specs.md)).
