---
status: done
added: 2026-12-21
priority: high
---

# e2e router --fresh: a guaranteed new run

Briefs say "run the spec twice on the committed sha" as speed or flake evidence, but the short lane submits through the job server, whose jobKey (tools/ci/pc-job.ts) dedupes identical runs and reuses a green of the same key for 12 h. Run 2 prints the same job id and times: not a second sample.

Goal: `pnpm e2e -- --fresh <specs>` mixes a nonce into the job env (TTE_E2E_FRESH), so the key differs; prints `e2e fresh: yes (reuse disabled)`; one line in docs/TESTING.md. No change to tools/gpu-queue/ctl.py.

## Outcome

Done. `--fresh` puts a per-call nonce (TTE_E2E_FRESH) in the job env, so the job key differs. Test: tests/repo/e2e-route-fresh-flag.test.ts (fails on old main: two --fresh calls had the same key).
