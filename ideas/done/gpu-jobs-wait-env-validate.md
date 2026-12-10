---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# gpu jobs wait: validate TTE_JOBS_POLL_MS / TTE_JOBS_UNREACHABLE_MS

`wait()` in tools/gpu-queue/jobs.ts read both env vars with plain `Number(...)`: a non-numeric poll gave NaN (1 ms nonstop ssh polling), a non-numeric budget never gave up. Digits only, else defaults (5000 ms, 15 min).
