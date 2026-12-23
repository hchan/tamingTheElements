---
status: idea
added: 2026-12-23
priority: low
class: process
size: S
---

# Two small cleanups from the 2026-12-23 builders

Follow-ups from finished builders' reports, filed together (owner: no micro-ideas).

1. `src/game/fx/event-fx.ts` keeps a local `ASSIST_END_HIT = 1` that mirrors `AssistEnd.hit` in `src/core/data/arcade.ts`, because `AssistEnd` is not exported from `src/core/index.ts` (depcruise `core-only-via-index`). Export it from the index (shared file: one builder) and import it, so the two cannot drift.
2. `tools/ci/pgrep-capped.ts` (coord-tick-pgrep-output-cap-1223) has no `docs/REPO-MAP.md` entry. Add one (shared file).

## Acceptance
- `git grep -n 'ASSIST_END_HIT = 1' src/game` is empty and event-fx imports `AssistEnd` via `@core`.
- `tests/repo/repo-map.test.ts` passes with the new tool listed.
