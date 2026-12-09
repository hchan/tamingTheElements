---
status: done
added: 2026-12-01
---

# Drop unused exports in projectile-view, tag-entry, void-stage

## Problem

Exports in src/game/views/projectile-view.ts, tag-entry.ts and void-stage.ts were not imported by any other file, which widens the public surface of src/game/views for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/game/views/projectile-view.ts, tag-entry.ts and void-stage.ts.

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: dropped `export` on the nine names (all only used in their own files); tsc -b clean.
