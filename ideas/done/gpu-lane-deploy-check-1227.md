---
status: done
added: 2026-12-27
priority: high
blocked-by: none
---

# gpu-lane-deploy-check-1227

After `gpu-lane-stuck-paused-1227` merges: run `gpu:setup`, then read `gpu:status`. "gpu lane paused, no recorded reason" confirms the hypothesis. The watchdog that was already running keeps the old code until it is restarted once (for example by a WSL restart, then any client call); only then does it resume the lane. If the lane is not reported paused and still starts nothing, check `gpu:list --all` for stashed or locked jobs.

2026-12-29: `pc:probe` reports "gpu lane paused, no recorded reason", which confirms the hypothesis. The restart is the owner's step; nothing here can be built before it.

## Outcome

2026-12-30: the lane is no longer paused. `pnpm pc:probe` reports the PC up with 0 GPU jobs and no pause note, and `gpu:status` shows gpu 0 running, 0 queued with no paused lane. Job `g-20261228225136-9fb6`, stuck behind the pause, did start (2026-12-29 14:45, per `gpu:log`). It then aborted on a stray-process false positive (a `ctl.py list` whose owner argument contains "gen"), fixed in `stray_gpu_procs`; the PC runs the old copy until the next `gpu:setup`. A new job, `g-20261230104913-d554`, was accepted with 0 ahead and started at once, then hit the same abort (the old copy, same process 837).
