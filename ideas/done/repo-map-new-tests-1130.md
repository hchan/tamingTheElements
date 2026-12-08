---
status: done
merge: f46f1e5c4
size: S
added: 2026-11-30
---
# REPO-MAP: list the new PC-offload tools and tests

Add tools/ci/e2e-p0.ts, pool-battery.ts, red-notices.ts and tests/repo/{e2e-p0,red-notices,pc-gate-hourly}.test.ts to docs/REPO-MAP.md in the format the pinning test expects. Files: docs/REPO-MAP.md only (shared file: one agent). Acceptance: the repo-map test passes.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: coordinator follow-up filing 2026-11-30.
