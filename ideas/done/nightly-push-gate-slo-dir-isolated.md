---
status: done
priority: high
added: 2026-12-09
---

# Nightly push gate child gets an isolated TTE_SLO_DIR

Night 2026-12-09 NOT PUSHED. The push's gate:commit at d5c4fba runs tests/repo/stop-agent-pool-hook.test.ts, which at that sha read the live, shared tte-gate/slo-status.json (stale) and failed ~13 cases once the stale-base guard was passed. Set `TTE_SLO_DIR=<fresh empty dir>` in the gate child env in tools/ci/nightly-push.ts next to ALLOW_STALE_ENV. Test: the nightly-push gate env test asserts it points at an existing empty dir. HIGH: blocks the push. Plan: .scratch/push-path-plan.md.
