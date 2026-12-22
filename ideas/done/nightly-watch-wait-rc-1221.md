---
status: done
added: 2026-12-21
priority: high
Sim: no
---

# Nightly watcher collects a red run that gpu:wait reports by its rc

On 2026-12-21 the full nightly job raw-20261221-060009-full-6a0274 ended red (rc 1). `gpu:wait` exits with the job's own rc for a failed job (tools/gpu-queue/jobs.ts), so the watcher treated exit 1 as a client error, then looked the job up in `gpu:list --all`, which did not list it, and stopped with "not collecting"; collection was left to the 02:00 job.

Outcome: `waitSaysEnded` in tools/ci/nightly-watch.ts reads gpu:wait's own `job <id>: failed|done` line and collects once. Guard: tests/repo/nightly-watch-exit-handling.test.ts ("gpu:wait exits with the job rc and says the job failed, job list lacks it"), which fails on the old main.
