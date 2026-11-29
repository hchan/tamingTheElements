---
status: done
added: 2026-11-28
---

# touched-specs test red: e2e-durations.json misses more than 10 specs

`tests/repo/touched-specs.test.ts` ("has a positive smoke aggregate and a mostly complete spec list") fails on main at 1fa0f0c: more than 10 e2e specs have no entry in `tools/ci/e2e-durations.json` (seen during the ideas hygiene sweep, which touched only ideas/). Re-run the measuring step (see e2e-durations, 480dfa588) or add the missing specs, then re-run the test. Size S, sim-blocked: no. Shared file: `tools/ci/e2e-durations.json`.

## Shipped

Shipped 2026-11-28: added the 14 missing specs to `tools/ci/e2e-durations.json` as ESTIMATES (test count from the spec source, 10 s per test, the file mean). No browser run was made; the next `pnpm e2e:durations` from a full run overwrites them. Pinned by `tests/repo/touched-specs.test.ts`.
