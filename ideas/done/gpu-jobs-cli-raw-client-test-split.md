---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split the raw-job queue client tests out of gpu-jobs-cli.test.ts

Move the `describe('raw-job queue client')` block of tests/repo/gpu-jobs-cli.test.ts into tests/repo/gpu-queue-raw-client.test.ts, copying only the setup it uses (sink, FAKE_SSH, tmp root/home setup, TTE_REMOTE env). Same total `it` count before and after; both files pass alone and together; original file under 300 lines; no shared mutable state.
