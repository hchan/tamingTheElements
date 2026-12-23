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

## Outcome

deferred: nightly window. The run (TTE_E2E_GL=gpu TTE_E2E_GL_ANGLE=vulkan, `pnpm e2e --workers 3`, job raw-20261223-050237-full-1df2ab, 738 tests) started 22:03 and was killed by a Mac reboot at 22:31 (router SIGTERM, job cancelled by me at 22:51, no `e2e ran on:` line produced). Partial before the stop: about 336 of 738 done in about 28 min, 2 specs red after retry (move-backward.spec.ts:79 pax backing away; ambient-overlays-stages.spec.ts:21 water stage weather overlay), not compared with known-red.json. Pace was slower than the 15m36s SwiftShader full run, so the A/B 73% gain did not hold for the suite so far (unverified, partial). Not resubmitted: past 22:45 and the 23:00 nightly owns the lane. Re-run in a free window; no verdict on the default.

Triage 2026-12-23: not done despite the Outcome section. The full-suite run was killed (Mac reboot) and deferred, no verdict on the default; the remainder is one full vulkan 3-worker run in a free window and the default decision. Kept in brainstorm.
