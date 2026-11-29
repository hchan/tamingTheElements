---
status: in-progress
added: 2026-11-28
---

# e2e via the job server: short lane with a max queue wait

Slice 1 of [e2e-on-the-job-server](../brainstorm/e2e-on-the-job-server.md). Today `viaQueue` in `tools/ci/e2e-route-remote.ts` is true only for the
full lane (`TTE_E2E_VIA_QUEUE=1`), and `routeQueued` in `tools/ci/e2e-route.ts` skips the probe, the wait and the Mac.

## Goal

Let short runs (<= 150 tests) use the `cpu-short` lane with the router's Mac fallback kept: submit-raw already returns `ahead`
(jobs queued before ours); if `ahead > 0` and the policy allows the Mac, cancel our own job and fall back after
`pcBusyWaitSec` (600 s default) instead of waiting in the queue.

## Files (3)

- `tools/ci/e2e-route-remote.ts` (`viaQueue`: allow lane `short` under a second opt-in `TTE_E2E_VIA_QUEUE=short`; `runQueued` takes the lane; surface `ahead`).
- `tools/ci/e2e-route.ts` (`routeQueued`: on busy plus `macOk`, poll the queue up to the limit, cancel own job, hand over to the existing decide loop with a "queue busy" reason; the `e2e ran on:` line already prints the `raw-` id).
- one test file under `tests/repo/` for the new branch (fake queue client; no browsers).

## Acceptance

Unit tests: free lane runs on the PC; busy lane past the limit cancels only our job and falls back; `--pc`/`--pc-detach` never fall back; exit 97 maps to the existing "PC refused" class (96-class text), 95 is no longer produced on this path. No change to `src/core`, `ctl.py` or the PC.

## DO NOT

Do not change the default path; opt-in only. Do not touch `tools/gpu-queue/`.
