---
status: done
priority: low
added: 2026-12-08
---

# Real-sim bench support HUD e2e

Goal: Playwright spec driving a real 2v2 sim (no injected hook) asserting heal/cleanse/boost markers on the right bench chip, incl. same-tick swap, plus a screenshot.

Done: spec tests/e2e/bench-support-real-sim.spec.ts plus view probe `__TTE__.benchSupportLabelSlots`; see [bench-support-hud-feed](../in-progress/bench-support-hud-feed.md). Long gate.
