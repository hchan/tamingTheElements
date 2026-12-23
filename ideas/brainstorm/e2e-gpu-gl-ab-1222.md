---
status: idea
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# A/B: hardware GL (RTX 4060) vs SwiftShader for e2e

Goal: the full suite (about 750 tests) would take an estimated 60-80 min on the PC with 3 workers, and PC CPU is saturated (load1 about 27 on 12 cores, scout 2026-12-22). SwiftShader is the main cost; hardware GL has never been measured. Add an opt-in `TTE_E2E_GL=gpu` (`TTE_E2E_GL_ANGLE=vulkan` for the second try): `playwright.config.ts` swaps the SwiftShader args for hardware ANGLE (`tools/ci/e2e-gl.ts`), and the router forwards the variable into the PC job env. Default unchanged.

Acceptance: gpu runs report a non-SwiftShader renderer, the same pass count, and a median Playwright wall at least 30% lower; otherwise the flag stays off and the Outcome records the numbers (measurements).
