---
status: idea
added: 2026-11-29
---

# Builder vitest and gate:fast still run on the Mac

Owner 2026-11-29: delegate heavy work to the 4060 PC. `check:builder` is routed pc-first in tools/ci/offload-routes.json, yet builder worktrees
(for example agent-afdcf4cee65d7624b) ran two vitest processes at about 100% CPU each on the Mac, and one `test:repo` took 302 s.

- Find why they stay local (likely `tte.remote` unset in new worktrees, or the builders call `gate:fast` directly instead of `check:builder`).
- Make new worktrees inherit the remote setting (never write host, IP, user or key into the repo) and make `gate:fast` use the route.
- Measure: record Mac and PC wall times for one gate:fast in one table; keep the PC only if it is faster or cheaper for Mac load.
- Files: tools/ci (route and gate wiring), tests/repo/offload-routes.test.ts. No sim files.
