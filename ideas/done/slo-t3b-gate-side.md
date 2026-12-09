---
status: done
added: 2026-12-01
Sim: no
---

# SLO T3b: gate side

- `decide()` (tools/ci/pc-gate-logic.ts): by day a nightly run pending longer than `NIGHTLY_MAX_RUN_MS` (3 h, slo.json maxRunH) no longer skips the gate, so a daytime nightly retry blocks at most one slot. Unknown start still blocks; the night window is unchanged.
- Status records `sentPriority` ('top') and `queuePlace` ('queued' | 'running', from the queue's `queued()`; the queue exposes no numeric place) at submit; `pc:gate status` prints them.
- Tick appends deduped `pc-gate SLO BREACH <stage> missed=N` lines from slo-status.json (unacked breach/escalate), keyed `stage:count`.
