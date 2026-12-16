---
status: done
added: 2026-12-16
priority: medium
size: S
---

# Attribute every PC job cancel (caller, reason, job id, time)

PC full-e2e jobs were cancelled from outside twice in one night with no record of who did it: raw-20261216-060845-full-400e87 (exit 130, verdict not-run) and the earlier bb30892 job (SIGTERM after 4407 s).

## Cancel paths found
Every TS path ends in `QueueClient.cancelRaw` (tools/gpu-queue/client.ts): pc-gate supersede (tools/ci/pc-gate.ts), gate-pc and check-pc timeouts, e2e-route-remote (abort, queue-busy, `--pc-cancel`), `pnpm gpu:cancel` (tools/gpu-queue/jobs.ts, calls `ask` directly) and `gpu:admin cancel`. Server side only a cross-owner `--force` wrote an audit line (admin-cancel.log).

## Plan
One line per cancel in `tte-gate/cancels.jsonl` (at, caller, reason, rawId), written by cancelRaw and gpu:cancel; nightly collect appends it to the reason of a not-run status.
