---
status: done
added: 2026-12-02
---

# Unit test for status-dot-view

Problem: `src/game/fx/status-dot-view.ts` (`drawDotLoop`, `DOT_LOOP_STATUSES`) has no unit test of its drawing logic; `status-fx.test.ts` only checks set membership.

Proposed fix: pure tests with a recording Graphics fake: which statuses draw, per-status primitive counts, colour passthrough, geometry staying inside the body box, reduced = static and deterministic, unknown status draws nothing.

Test: `src/game/fx/status-dot-view.test.ts`. sim: no. size: S.
