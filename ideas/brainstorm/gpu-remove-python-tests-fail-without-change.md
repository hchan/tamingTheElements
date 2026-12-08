---
status: idea
added: 2026-12-07
sim: no
size: S
---

# gpu:remove Python tests not shown to fail without the change

## Problem

The Remove tests in tools/gpu-queue/test_ctl.py (branch worktree-agent-ac46cf62a65a997dc) were not shown to fail against the old ctl.py.

## Proposed fix

After merge, run them against the pre-change ctl.py and record the result in this idea or the commit.

## Test

The Remove tests fail against the pre-change ctl.py and pass against the new one; record both runs.
