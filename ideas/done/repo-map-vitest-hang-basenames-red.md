---
status: done
added: 2026-12-16
sim: no
priority: high
---
# repo-map-vitest-hang-basenames-red

`tests/repo/links.test.ts` ("docs/REPO-MAP.md: backticked directories and root files exist") is red on main 549b201a9 and on branches: it reports `vitest-hang-detect.ts` and `vitest-hang-watchdog.ts` as missing. The files exist in tools/ci/, so the REPO-MAP row names them bare (no `tools/ci/` prefix) where the test resolves from the repo root. This also made the PC `gate:commit` red (test step) for gate-pc-exit-125-not-red. Fix: prefix the paths in docs/REPO-MAP.md (or list them in the test's basename allowance).

Fixed in 1966e036c (repomap-hang-paths): both names now carry tools/ci/ paths; links.test.ts passes on main.
