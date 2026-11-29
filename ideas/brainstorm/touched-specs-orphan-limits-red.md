---
status: idea
added: 2026-11-29
sim: no
size: S
---

# tests/repo/touched-specs.test.ts red on main (orphan limits)

Two assertions fail on main: 6 orphans against a limit of 5, and 11 against 10. Cause not yet diagnosed.

Work: run `pnpm vitest run tests/repo/touched-specs.test.ts`, find which specs or tests are the orphans (likely new specs missing from the tier or touched-spec map, e.g. tools/ci/test-tiers.json), map them, do not just raise the limits. Shared file: tools/ci/test-tiers.json, one builder only.
