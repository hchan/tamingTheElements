---
status: done
added: 2026-12-11
sim: no
size: S
priority: high
---

# gpu-queue: reconcile must not overwrite a newer meta write

`status`, `list` and `log` call `reconcile()`, which read meta, decided `lost`/`running`/`queued` and wrote it back. A runner write of the final result between that read and write was overwritten (PC gate jobs died as rc 93 twice on 2026-12-11 while probes polled status).

Fix: reconcile writes through `write_meta_if_unchanged` (compare-and-swap under a per-job flock; the runner's `write_meta` takes the same lock). A changed record means the runner wrote newer state, so reconcile drops its stale decision. Tests: `ReconcileStaleWrite` in tools/gpu-queue/test_ctl.py. Deploy with `corepack pnpm gpu:setup` (no --rotate).
