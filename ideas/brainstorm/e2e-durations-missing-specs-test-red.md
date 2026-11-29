---
status: idea
added: 2026-11-28
---

# touched-specs test red: e2e-durations.json misses more than 10 specs

`tests/repo/touched-specs.test.ts` ("has a positive smoke aggregate and a mostly complete spec list") fails on main at 1fa0f0c: more than 10 e2e specs have no entry in `tools/ci/e2e-durations.json` (seen during the ideas hygiene sweep, which touched only ideas/). Re-run the measuring step (see e2e-durations, 480dfa588) or add the missing specs, then re-run the test. Size S, sim-blocked: no. Shared file: `tools/ci/e2e-durations.json`.
