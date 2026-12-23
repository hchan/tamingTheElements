---
status: done
added: 2026-12-22
priority: high
class: bug
---

# e2e router drops TTE_E2E_* env on the way to the PC job

`TTE_E2E_FLOOR_FULL=1 pnpm e2e -- <spec>` gave the default run's job and timings: the router sent no caller env to the PC job, and the server deduped the identical tree into the earlier job. Rotated specs' full mode therefore never ran on the PC.

## Plan

Forward `^TTE_E2E_[A-Z0-9_]+$` (minus router controls and unsafe values; never SHOT_DIR, which is a Mac path) into the job spec env. jobKey hashes the env, so a different env is a different job. Env building moves to tools/ci/e2e-route-env.ts and buildSpec to e2e-route-spec.ts (e2e-route-remote.ts was at the 500-line cap).

## Outcome

Fixed (row in docs/QA-REGRESSIONS.md): the router forwards allowlisted TTE_E2E_* vars into the job env (tools/ci/e2e-route-env.ts), so jobKey differs per value. Test: tests/repo/e2e-route-env-passthrough.test.ts (it imports the new module, so it fails on old main). Proof run in the builder report.
