---
status: done
added: 2026-12-13
priority: low
---

# ctl-py-atomic-init

## Problem

`cmd_init` in `tools/gpu-queue/ctl.py` wrote `pueue.yml`, `token` and `admin.token` non-atomically (open "w" / O_TRUNC): a crash or full disk left a torn pueue.yml that `os.path.exists` treated as present forever, and `--rotate` truncated `token` while a poller could read an empty secret. `ensure()` also let a missing pueued binary raise FileNotFoundError (traceback, exit 1).

## Fix

New `atomic_text(path, text, mode)` (unique tmp in the same dir, 0600 for tokens, `os.replace`, tmp removed on failure). `ensure()` maps OSError from the pueued launch to `Exit(97)` like `pq()`. Tests: `InitAtomic` in `test_ctl.py`.
