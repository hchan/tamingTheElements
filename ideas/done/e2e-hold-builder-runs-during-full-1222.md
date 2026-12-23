---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: process
---

# Hold builder short e2e runs while a full run holds the PC

The on-demand full e2e on 4607d32 had a new load-flake red: builder short runs and a GL A/B overlapped it. The router should queue short-lane builder jobs behind a running full-lane job, with an explicit override for the coordinator. The router stays PC-only. Test in tests/repo with fake queue state.

## Outcome

Short queued jobs now hold while cpu-full is busy (`tools/ci/e2e-route-hold.ts`, wired in `runQueued`); override `TTE_E2E_NO_HOLD_FOR_FULL=1`. Test: `tests/repo/e2e-route-hold-for-full.test.ts`.
