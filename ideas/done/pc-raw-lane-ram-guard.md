---
status: done
added: 2026-12-01
---

# PC raw lanes: hold new jobs under the RAM floor

The PC hit about 70 MB free with load near 60 and ssh resets while cpu-short, cpu-unit and cpu-full jobs kept starting. The watchdog only
paused the cpu groups after 30 s of low RAM and a submit between ticks started at once.

Done in `tools/gpu-queue/ctl.py`: `RAM_FLOOR_MB` (4096, env `TTE_JOBS_RAM_FLOOR_MB`). `submit-raw` pauses the cpu groups (`--wait`) before
queueing when MemAvailable is under the floor, so the job stays queued, never failed. The watchdog applies the same hold at once (no 30 s
wait) with hysteresis (release above 6 GB). `status` has `held: "held: free RAM X MB < floor 4096 MB"` while held. Tests in
`tools/gpu-queue/test_ctl.py` (RawJobs). Needs `pnpm gpu:setup` to deploy.
