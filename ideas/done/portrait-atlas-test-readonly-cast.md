---
status: done
size: S
added: 2026-11-30
---
# Fix readonly SheetsManifest cast in portrait-atlas-frames test

`tsc -b` reports a readonly `SheetsManifest` cast error in `tests/repo/portrait-atlas-frames.test.ts`. Fix the cast so `tsc -b` is clean. Files: tests/repo/portrait-atlas-frames.test.ts. No src/core. No laptop gates. Source: storedstatus builder report 2026-11-30.
