---
status: done
added: 2026-11-16
sim: no (profiling; sim changes unlikely) | size: medium | blocked-by: none
---

# Performance pass (frame time, memory, mobile)

Goal: measure and cut frame time, per-tick allocation and memory on desktop and mid-range phones; budget per scene; profile particle and filter use.

Why: more art, weather layers and filters are landing; phones are a target (see qa-phone-landscape-touch (idea removed)).

- Size: M.
- Dependencies: headless profiling only (no visible browsers); the per-tick allocation test and perf-budget-reviewer already exist. Sim changes unlikely.
- GPU-suitable: no.
- Owner-gated: no (bundle size is irrelevant to the owner; frame time is not).

## Findings 2026-11-28 (slice 1: sim per-tick cost and churn, headless Node)

Already in place (not redone): `tests/repo/sim-perf.test.ts` (ms/tick bound 0.5, structural no-realloc, retained-heap growth over 20000 ticks),
`tests/e2e/perf.spec.ts` (best-of-6 frame windows), docs/PERFORMANCE.md.

- Measurement: `step()` with the sim-perf workload (2 teams, random commands, buff every 60 ticks), 20000 ticks after 3000 warm-up: 0.010 ms/tick
  (50x under the 0.5 ms budget; 1 run, Node, Mac, machine not idle).
- Measurement: `node --trace-gc` over 23000 ticks shows steady scavenges of about 4 MB every 20 ms of wall time (about 0.12-0.17 ms each; heap returns
  to the same 10.2 MB baseline, no growth).
- Estimate: about 5 KB of short-lived garbage per tick (4 MB per about 770 ticks), about 260 KB/s at 50 Hz. Young-gen only, no retained growth; not worth a
  src/core change (out of scope here anyway). The owed gap is a frame-level allocation probe on the Phaser side, not the sim.
- No clear small src/game hotspot was identified in this slice; no code change made.

Next slices: (1) headless Chromium per-scene frame time via the perf spec across arena/menu/world-tour scenes (PC router); (2) per-frame allocation
in src/game via CDP heap sampling; (3) particle and filter counts per scene.

Progress (2026-11-28, ideas hygiene): b7df32c7c shipped sim measurements only. Remains: per-scene frame time, allocation sampling, particle and filter counts.
