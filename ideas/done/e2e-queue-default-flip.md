---
status: done
added: 2026-11-28
---

# e2e via the job server: soak evidence, then make the queue the default for full runs

Slice 3 of [e2e-on-the-job-server](../done/e2e-on-the-job-server.md). Blocked by [e2e-queue-watchdog-cpu-lanes](../done/e2e-queue-watchdog-cpu-lanes.md) and
about a week of `TTE_E2E_VIA_QUEUE=1` use (the nightly job already submits that way, see docs/TESTING.md).

## Goal

Flip the full lane default to the queue (opt-out `TTE_E2E_VIA_QUEUE=0`), keep the direct lock path for one release as the fallback, and
bring the docs in line: lane lock and the `95` code remain only for the direct path; the `e2e ran on:` line already prints
`queue job raw-<id>`.

## Files (3)

- `tools/ci/e2e-route-remote.ts` (`viaQueue` default) and `tools/ci/e2e-route.ts` (the `d.queue` creation condition on line ~236).
- `docs/TESTING.md` "Routing e2e to the PC" and `.claude/rules/gpu-pc.md`, `tools/ci/offload-routes.json` notes (one commit; counts as the third file group; split if a test pins more).

## Acceptance

Evidence in the PR text: count of queued full runs vs direct, any exit 93/97 in the nightly status files, and one same-sha comparison of
a queued and a direct full run (same pass/fail set). `gate:commit` green. Coordinator merges outside live e2e runs.

## DO NOT

Do not remove the direct path. No `src/core`.

## Status 2026-11-28

Code and docs/TESTING.md flipped (default queue, opt-out `TTE_E2E_VIA_QUEUE=0`; direct path kept). Still owed, so the idea stays in-progress: the soak evidence (queued vs direct counts, exit 93/97 in nightly status files, same-sha queued-vs-direct comparison) was not gathered by this WP (no browsers, no PC access). Also owed: the `.claude/rules/gpu-pc.md` and `tools/ci/offload-routes.json` notes (claimed elsewhere).

Note (2026-12-01): moved back from in-progress to brainstorm, no commits for 2 days (followups-1201d).

Done: a4dc36f59
