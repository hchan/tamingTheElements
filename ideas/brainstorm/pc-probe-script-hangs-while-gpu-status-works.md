---
status: idea
added: 2026-11-30
---

# pc:probe times out while gpu:status works on the same ssh transport

Measured 2026-11-30 (Mac load1 about 22-25, PC cpu-short 1 running): after the 3-try, 15 s-per-try probe (ConnectTimeout 12), `pnpm pc:probe` still printed "PC down (timeout after 3 tries)" while `pnpm gpu:status` in the same minute answered at once. Both use `sshArgs` (`wsl -d Ubuntu --cd ~ -- ...`), so the difference is the probe's remote script (`bash -s` with the script on stdin: ps, nvidia-smi, flock lane checks, grep over `jobs/*`) or stdin handling, not the link. Earlier the same day the probe gave exit 255 (unreachable) three times.

Next: have the probe record which phase it reached (a `echo phase=...` line flushed per step, kept from partial stdout on timeout) and the ssh stderr category (reset, banner timeout, refused; never host or user), and time each step on the PC with `pnpm gpu:status`-style caps only. Consider replacing the stdin script by a small `ctl.sh probe` already on the PC. Then decide whether `down` may be declared when gpu:status-style `caps` succeeds.
