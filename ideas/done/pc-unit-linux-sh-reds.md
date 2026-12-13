---
status: done
added: 2026-12-13
priority: high
---

# PC unit reds: ai-measure needs zsh, disk-guard empty worktree list

PC unit job raw-20261213-140443-unit-3c9700 (main 96dbb37, Linux) had two named reds, two causes:

- `disk-guard-tier7`: real bug, also red on the Mac. In a repo with no worktrees `WTL` is empty, but `done <<< "$WTL"` still yields one empty
  line, so tier 1 ran `git worktree remove` with an empty path and the script exited 1. Fixed in `tools/ci/disk-guard.sh` (skip an empty path).
- `sh-scripts-hardening` ai-measure: Linux-only. `tools/sim/ai-measure.sh` is `#!/bin/zsh`; the PC has no zsh, so spawnSync returned status null
  (ENOENT). Nine more ai-measure cases in `sh-sim-scripts-argv` failed the same way. They now skip when zsh is absent (`tests/repo/helpers/has-zsh.ts`).
  Verified by running both files with a PATH lacking zsh: 10 passed, 9 skipped.
