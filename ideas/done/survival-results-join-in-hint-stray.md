---
status: idea
priority: low
sim: no
added: 2026-12-14
---

# Survival results: "Press to join in (J)" box still visible

In the Survival results screenshot a dark "Press to join in (J)" box shows above the fighters, although Survival runs have no join-in prompt (hooks.survival skips onHost). Find what renders it (likely a leftover element from the last arena) and remove it. Acceptance: no such text on the Survival results; assert in tests/e2e/versus-survival.spec.ts.
