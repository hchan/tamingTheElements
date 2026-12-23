---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: chore
blocked-by: e2e-gpu-gl-ab-1222 (opt-in TTE_E2E_GL branch must merge first)
---

# Full e2e on vulkan llvmpipe at 3 workers, then decide the default

The A/B on 13 tests measured `TTE_E2E_GL=gpu` with `TTE_E2E_GL_ANGLE=vulkan` at a median of 2m47s, against 10m08s for SwiftShader (about 73% faster, 13/13 passing). Run one full suite with it at 3 workers on the PC through the router. Compare wall time, reds and flakes with the last SwiftShader full run, and diff screenshots from the visual specs. Make it the default only if there are no new reds and no visual diffs. Record both runs' `e2e ran on:` lines in the Outcome.
