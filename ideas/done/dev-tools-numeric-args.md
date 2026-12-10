---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Dev tools numeric args

- worktree-prune-parse `num()` accepted "", " ", 0x10, 1e3 via Number(); require a plain decimal.
- control-streaks.mts `flag()` only read `--level=N`; match exactly, support `--name N`, exit 2 on bad numbers.
- deploy-pages.ts header and usage list the same flags.
