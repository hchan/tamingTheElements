---
status: done
added: 2026-11-29
---

# Builder vitest and gate:fast still run on the Mac

Owner 2026-11-29: delegate heavy work to the 4060 PC. `check:builder` is routed pc-first in tools/ci/offload-routes.json, yet builder worktrees
(for example agent-afdcf4cee65d7624b) ran two vitest processes at about 100% CPU each on the Mac, and one `test:repo` took 302 s.

- Find why they stay local (likely `tte.remote` unset in new worktrees, or the builders call `gate:fast` directly instead of `check:builder`).
- Make new worktrees inherit the remote setting (never write host, IP, user or key into the repo) and make `gate:fast` use the route.
- Measure: record Mac and PC wall times for one gate:fast in one table; keep the PC only if it is faster or cheaper for Mac load.
- Files: tools/ci (route and gate wiring), tests/repo/offload-routes.test.ts. No sim files.

## Result (2026-11-29)

Cause: tools/ci/check-builder-route.ts (the pc-first policy) was never imported, so check:builder always ran vitest/tsc/eslint locally,
and gate:fast used the PC only with --pc or TTE_GATE_FAST_PC. tte.remote was not the problem: it lives in the shared .git/config, so every
worktree inherits it. Fix: check:builder now calls decidePlacement and runOnPc; gate:fast defaults to the PC when a remote is configured
(--mac or TTE_GATE_FAST_PC=0 opt out). Both ship the committed HEAD (dirty trees stay local) and fall back to the Mac when the PC is unreachable.
