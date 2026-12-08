---
status: done
added: 2026-11-30
---

# GPU job that dies without a numeric result is lost (93), not red (1)

Brief B4 of the epic fix plan (#9). `tools/gpu-queue/client.ts` `waitRaw` now maps a `failed` state with no numeric rc to 93 via `finalExit` (was 1), so an infra fault does not start red-main or nightly-fix loops. Callers already treat 93 as not-run (`NOT_RUN_RCS` in pc-gate-logic.ts).

Follow-up: the same fallback exists in `tools/gpu-queue/ctl.py` (~:249-253); left to B8 (ctl.py owner). Make it report a lost state for a failed job with no rc.
