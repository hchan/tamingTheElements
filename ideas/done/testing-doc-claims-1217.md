---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# TESTING.md claims check

Checked docs/TESTING.md against package.json scripts, vitest projects, e2e router exit codes and the cadence anchor.
Fixed 2 drifts: the pre-merge set listed `pnpm e2e` (contradicts the push rule: e2e is the nightly safety net), and
exit 96 was "PC refused the job" in the nightly section but is a frames stall in the router. Pinned by
`tests/repo/testing-doc-claims.test.ts`.
