---
status: done
added: 2026-12-22
priority: high
size: S
sim: no
class: process
---

# A/B: hardware GL (RTX 4060) vs SwiftShader for e2e

Goal: the full suite (about 750 tests) would take an estimated 60-80 min on the PC with 3 workers, and PC CPU is saturated (load1 about 27 on 12 cores, scout 2026-12-22). SwiftShader is the main cost; hardware GL has never been measured. Add an opt-in `TTE_E2E_GL=gpu` (`TTE_E2E_GL_ANGLE=vulkan` for the second try): `playwright.config.ts` swaps the SwiftShader args for hardware ANGLE (`tools/ci/e2e-gl.ts`), and the router forwards the variable into the PC job env. Default unchanged.

Acceptance: gpu runs report a non-SwiftShader renderer, the same pass count, and a median Playwright wall at least 30% lower; otherwise the flag stays off and the Outcome records the numbers (measurements).

## Outcome (2026-12-22)

Built: `tools/ci/e2e-gl.ts` (`glLaunchArgs`, `glJobEnv`), `playwright.config.ts` uses it, the router forwards `TTE_E2E_GL` and `TTE_E2E_GL_ANGLE` into the PC job env (`Parsed.jobEnv`, so gpu and default runs have different job keys). Default unchanged (SwiftShader). Test: `tests/repo/e2e-gl-mode.test.ts`. Stale worker-count comment fixed (3).

A/B on the PC short lane (measurements): `combo-anchor.spec.ts` + `status-ring.spec.ts` + a throwaway renderer probe spec (13 tests, 1 worker). Repeat runs need `--fresh`: an empty commit keeps the same tree, so the server reused the earlier green (default run 2 first came back as run 1's job; discarded).

| mode | renderer string (measured) | pass | wall | load1 avg / max |
|---|---|---|---|---|
| default, run 1 | ANGLE Vulkan SwiftShader | 13/13 | 10m08s | 9.4 / 11 |
| default, run 2 (--fresh) | SwiftShader | 13/13 | 10m08s | 9.9 / 12.3 |
| `TTE_E2E_GL=gpu` (angle=gl) | still SwiftShader (no hardware GL path) | 12/13, combo-anchor 1680x720 test 6 red twice | 19m08s | 10.4 / 13.1 |
| `gpu` + `TTE_E2E_GL_ANGLE=vulkan`, run 1 | ANGLE Mesa Vulkan llvmpipe | 13/13 | 2m53s | 11.5 / 12.9 |
| `gpu` + vulkan, run 2 (--fresh) | llvmpipe | 13/13 | 2m40s | 9.8 / 11.6 |

Median wall: default 10m08s, vulkan 2m47s (about 73% lower, measurement; load comparable). The angle=gl run queued 510 s behind other jobs, but its own load1 was similar, so its slowdown and red are not explained by load; treat angle=gl as unusable.

Caveat, important: the renderer is Mesa **llvmpipe** (a CPU rasteriser behind Vulkan), NOT the RTX 4060. The 4060 was not used. The win is llvmpipe being much faster than SwiftShader, so it still costs CPU, not GPU. Only two specs (including pixel-diff status-ring tiles) were checked; a full-suite run with 3 workers and a visual comparison are still owed before making it the default. Flag stays opt-in. Follow-ups: a real GPU path (nvidia Vulkan ICD in WSL) and a full-suite A/B.
