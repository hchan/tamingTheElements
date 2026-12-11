---
status: done
sim: no
size: S
added: 2026-12-08
---

# disk-guard tests: use scratchGit

Six tests/repo disk-guard files copy a local `execFileSync('git', ['-c','user.email=t@t', ...])` helper. Replace them with `scratchGit` from tests/repo/scratch-git-testkit.ts, keeping the hermetic env scrubbing untouched.
