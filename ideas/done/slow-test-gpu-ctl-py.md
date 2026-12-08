---
status: done
added: 2026-11-29
---

# Cut the gpu-ctl Python suite to under 15 s

`tests/repo/gpu-ctl-py.test.ts` runs `tools/gpu-queue/test_ctl.py` (53 tests, fake pueue subprocesses); about 85 s together with gpu-jobs-cli (m). Goal: under about 15 s keeping every assertion: share fixtures, fake sleeps, avoid real subprocess waits. The gpu-jobs-cli test belongs to another builder.

## Progress
- DONE slice (merged): profile, then cut

Done: merged on main as 22b5f07bb Merge Merge speed up gpu-ctl python suite (slow-test-gpu-ctl-py).
