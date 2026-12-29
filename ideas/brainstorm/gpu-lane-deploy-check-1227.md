---
status: idea
added: 2026-12-27
priority: high
blocked-by: the owner's WSL restart on the PC
---

# gpu-lane-deploy-check-1227

After `gpu-lane-stuck-paused-1227` merges: run `gpu:setup`, then read `gpu:status`. "gpu lane paused, no recorded reason" confirms the hypothesis. The watchdog that was already running keeps the old code until it is restarted once (for example by a WSL restart, then any client call); only then does it resume the lane. If the lane is not reported paused and still starts nothing, check `gpu:list --all` for stashed or locked jobs.

2026-12-29: `pc:probe` reports "gpu lane paused, no recorded reason", which confirms the hypothesis. The restart is the owner's step; nothing here can be built before it.
