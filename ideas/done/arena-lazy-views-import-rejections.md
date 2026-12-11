---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# arena-lazy-views: swallow rejected optional chunk imports

## Problem

src/game/scenes/arena-lazy-views.ts starts about 17 `void import(...).then(...)` loads with no rejection handler. One failed chunk gives an unhandled rejection on every arena mount, though every view is optional decoration.

## Fix

A local `optional(p)` helper that swallows the rejection; no other behaviour change.

## Test

src/game/scenes/arena-lazy-views-rejection.test.ts: danger-view import rejects, no unhandled rejection, other mounts still run.
