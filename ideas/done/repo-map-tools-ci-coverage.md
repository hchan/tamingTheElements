---
status: done
size: S
added: 2026-11-30
---
# REPO-MAP: describe the remaining tools/ci and tests/repo files

docs/REPO-MAP.md omits many tools/ci and tests/repo files (pool-disk, pool-launch, pc-probe, touched-specs, nightly-fix-logic-*). List each with a one-line description read from the file header. File: docs/REPO-MAP.md only (single agent, shared file). Acceptance: tests/repo/repo-map.test.ts passes; no guessed descriptions.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: coordinator follow-up filing 2026-11-30.
