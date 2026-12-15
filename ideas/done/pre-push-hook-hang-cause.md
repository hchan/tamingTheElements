---
status: done
added: 2026-12-14
priority: medium
sim: no
---

# Pre-push hook 845 s hang: cause search

Follow-up of ideas/done/hook-hardening-docs-only-timeout.md (PC unit run, 845 s = default budget 840 s + 5).

## Findings

- The process-group watchdog (`set -m`, `kill -TERM -- -$wpid`, commit 522ee8fa1) already exists, so the "unreaped sleep" hypothesis is moot.
- Not reproduced on macOS with a stubbed pnpm and node `spawnSync` (the same harness as the test): step exits at once (0.15-0.28 s, 30 runs),
  step leaves a background grandchild (0.18 s), step outlives the budget (killed at the budget, rc 2, 20.2 s for 20 s), `wait` on the
  watchdog pid never blocked. No leaked watchdog `sleep` was left after the runs.
- Not tried: Linux/WSL (the PC). No bash-capable image was available locally. The remaining suspects are Linux-only (job-control pgid race under a
  non-tty parent, or the vitest worker's pipes being held by a grandchild). If it recurs, capture `ps -eo pid,ppid,pgid,command` during the hang.
- Pinned in tests/repo/hook-hardening.test.ts: exit-at-once with a 300 s budget, background grandchild, and budget kill all finish within seconds.
