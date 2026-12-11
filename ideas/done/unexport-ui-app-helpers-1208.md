---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport single-file UI and app helpers

Files src/ui/screens/portal-fx.ts, src/ui/screens/tour-map.ts, src/game/boot/presentation.ts, src/game/app/touch-controls.ts, src/game/app/flow-kit.ts.
Drop `export` on prefersReducedMotion, regionText, isTypingTarget, holdAction, memTesterStore (each used only inside its own file).
Premise: `git grep -nw "<name>"` per name shows only same-file hits (src, tests, tools checked 2026-12-08: confirmed for all five).
Test: typecheck, lint, depcruise, vitest on src/ui/screens and src/game/app/touch-controls.test.ts. No behaviour change.
