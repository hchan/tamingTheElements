---
slug: spawn-timeout-load-flake-scan-1216
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Raise tight child-process timeouts in repo tests

Scan of `timeout:` options in tests/repo after the pre-push-hook flake (f5c8ab2d8). Vitest testTimeout is 240 s, so 180_000 fits.

Raised 60_000 (60000) to 180_000 on the tsx/pnpm-exec/`node --import tsx` child (20 spawn sites, 15 files, none a deliberate kill path):
- sim-tools-unknown-flag-b (2), sim-cli-int (2), idea-relink-cli (2), board-paper-args (2), argv-reject-last-three (2), touched-specs-quotepath (1, tsx), tools-unknown-flag-c, team-weakness-args, stun-lock-tool, snag-trap-teams-mode, sim-tools-unknown-flag, scout-brief-check, scout-already-done-check, run-ledger, merge-queue-safety (line 199, tsx merge-queue).

Left (cap 15 files, follow-up if they flake): about 34 more files with 60_000 tsx/pnpm spawns (e.g. disk-guard-log, pc-job-waiter-pkill, e2e-preview-server, cpu-slot-settles, pc-probe, pc-job, reject-bare-sleep-loops-hook, always5-metrics, bake-source-hash-args, mjs-tools-argv, ideas-report-cli, idea-audit, dropped-test-cases, docs-pnpm-scripts, coord-state-lease, e2e-port-argv, fun-noise-cli, gen-frame-trace-args, hazard-dodge-probe-args). Plain `git init/add/grep` 60_000 spawns on tiny temp repos (merge-queue-safety, auto-queue-chain-read-candidates) left: little work. 120_000 sites left (already at the floor). vitest-hang-detect, pc-job-waiter-pkill, pc-gate-early-alarm test kill/timeout paths: untouched. Short 10-30 s timeouts on shell scripts (wait-until, sh-scripts-hardening, script-usage-and-cd-guards gen) left: not tsx/pnpm work.
