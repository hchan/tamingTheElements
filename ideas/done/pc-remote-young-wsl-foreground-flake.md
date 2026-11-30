---
status: done
added: 2026-11-30
---

# pc-remote "young WSL" foreground test loses line 1 under load

Cause class: flaky test (cpu contention), not main code. Job raw-20261130-061456-unit-118c80 (unit lane, gate:commit, test step 273 s).

Evidence: `tests/repo/pc-remote.test.ts:173` (`runs in the foreground (with a warning) when the WSL instance is young`) got `'line 2\nline 3\n'`, expected `'line 1\nline 2\nline 3\n'`. The other two reds in that job were ideas-metadata tests, fixed on main since (see pc-gate-transient-main-reds). It did not recur in the later unit jobs, so it is intermittent.

Likely race: `follow()` starts reading the foreground job's output.log after the fake job already wrote line 1, or re-opens at an offset greater than 0. Fix: make `follow` (or the fixture) read from byte 0 for a foreground job, and repeat the spec 50 times before and after the change (a spec that passes without the fix proves nothing).

## Resolution (2026-11-30, pc-remote-young-wsl-foreground-flake)

Already fixed on main by aa0dbdbb (`tee -a` in the `fg` helper of tools/ci/pc-remote.ts, 2026-11-29 23:43), before the 06:14 job that flaked; that job ran an older snapshot. Mechanism: `bash job.sh | tee out/output.log` starts both ends at once, and under CPU contention the job writes `line 1` before tee opens the file with O_TRUNC, so line 1 is lost. Measured with 8 busy loops, the three foreground specs run in a shell loop (vitest 5 has no `--repeat`): current main 0 of 20 runs failed; with the old `tee` (no `-a`) restored 10 of 10 runs failed. No code change needed; the existing spec "foreground run appends to output.log" pins the fix.
