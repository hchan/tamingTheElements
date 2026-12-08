---
status: done
added: 2026-11-30
---

# pc:probe times out while gpu:status works on the same ssh transport

Measured 2026-11-30 (Mac load1 about 22-25, PC cpu-short 1 running): after the 3-try, 15 s-per-try probe (ConnectTimeout 12), `pnpm pc:probe` still printed "PC down (timeout after 3 tries)" while `pnpm gpu:status` in the same minute answered at once. Both use `sshArgs` (`wsl -d Ubuntu --cd ~ -- ...`), so the difference is the probe's remote script (`bash -s` with the script on stdin: ps, nvidia-smi, flock lane checks, grep over `jobs/*`) or stdin handling, not the link. Earlier the same day the probe gave exit 255 (unreachable) three times.

Update (same WP): the probe now decides up/down with a tiny `echo` over the same ssh arguments as gpu:status, runs the lane/GPU script as an optional second step (failure gives `PC up: detail unavailable`), and records phase and an ssh error category. Live at lower Mac load (load1 about 5) three fresh probes all said up with full detail, so the earlier hang was not reproduced; what remains is only to find why the long script hung at Mac load 22-50.

Original next step: have the probe record which phase it reached (a `echo phase=...` line flushed per step, kept from partial stdout on timeout) and the ssh stderr category (reset, banner timeout, refused; never host or user), and time each step on the PC with `pnpm gpu:status`-style caps only. Consider replacing the stdin script by a small `ctl.sh probe` already on the PC. Then decide whether `down` may be declared when gpu:status-style `caps` succeeds.

Resolved (pc-probe-script-hangs WP): the detail script and tries were already bounded; the one unbounded step left was the post-verdict router-queue read (`readQueue`), which could hang pc:probe forever. It now gives up after QUEUE_READ_MS (10 s) and the line prints without the queue clause.
