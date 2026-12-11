---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Gem burst screenshot blocked: bursts are not mounted anywhere

## Finding

`src/game/fx/gem-burst.ts` and `gem-shapes.ts` are imported only by their own unit tests and `tests/repo`; no Arena or scene code calls `gemBurst`, and no `__TTE__` hook triggers one. A real-game screenshot of the per-element debris outlines is therefore impossible without a view mount (and a gem pickup/fizzle event source, which is sim-side).

## Next

- blocked-by: the Arena mount from gem-burst-debris-shapes (OPEN item) and the gem block in the sim (element-gems-g* ideas).
- Then add a screenshot spec following tests/e2e/ability-cue-shots.spec.ts and judge readability.
- Interim option: a dev-only `?ff=` preview scene drawing `shardOutline` for each element, no sim change.

**Closed 2026-12-09 (owner: brainstorm list must shrink):** dropped, not needed for the Dec 31 release (release-cut plan, DROP list). Reopen by moving back to ideas/brainstorm/.
