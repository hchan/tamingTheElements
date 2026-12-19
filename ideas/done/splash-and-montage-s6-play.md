---
status: done
added: 2026-12-11
sim: no
priority: medium
---

# Montage player (slice S6 of splash-and-montage-art)

`playMontage(node, steps, deps): () => void` in `src/game/app/vs-montage-play.ts`, test `vs-montage-play.dom.test.ts`. Applies each plan step to a node (data-montage-* attributes, `montage-step-<kind>` class) at its `startMs` through an injected `schedule`; the returned cancel stops pending steps. Reduced motion is the plan's single untimed step, played at once. Not wired to any screen, no art. Parent [splash-and-montage-art](../in-progress/splash-and-montage-art.md) stays open.

Note: `vsMontagePlan` uses the `team` backdrop slot although a `vs` slot exists; left unchanged, for the wiring slice to decide.
