---
status: done
added: 2026-12-01
---

# cpu-lane-resume-desync

## Problem

On the PC job server cpu-short sat with 4 queued and 0 running for 32+ minutes (load 9.7, 25 GB free, held None). `watchdog_tick` only ran `pueue start --group <cpu>` when `cpu_paused` was True; a group paused by anything else (pueued restart restoring pauses, older ctl, crash between pause and save_pause) was never resumed.

## Fix

When no cpu hold applies, start every cpu group that `pq_state()["groups"]` reports Paused. gpu logic unchanged; `cmd_pause` only touches gpu.

## Test

tools/gpu-queue/test_ctl.py Watchdog: paused group without flag is started; real `status: Paused` field; running groups not started; paused group under hold not started.
