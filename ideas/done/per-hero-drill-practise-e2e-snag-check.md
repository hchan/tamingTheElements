---
status: done
added: 2026-11-29
sim: no | size: S
blocked-by: none
---

# Per-hero drill: Practise e2e and Snag-only completion check

Goal: after the wiring in [per-hero-ability-tutorials](../brainstorm/per-hero-ability-tutorials.md) lands, add a Practise e2e spec for the drill, and verify that a Snag hit completes only the Snag box (no other drill step ticks).

Progress: 2026-11-29 done. tests/e2e/tutorial-hero-drill.spec.ts now has the hero-panel Details -> Learn this hero -> Practise e2e and a Snag-only completion check; 4 passed on PC.
