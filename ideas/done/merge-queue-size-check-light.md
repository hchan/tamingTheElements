---
status: done
priority: normal
size: S
added: 2026-11-29
---
# Cheap bundle guard before merge (no laptop gates)

A single unguarded `window.__TTE__` line in Hud.ts reached main and cost four PC gate runs (size:check red). With no-laptop-gates the merge runs only the conflict scan. Add a static check to the merge-queue cheap scan (and a repo test): any `__TTE__` reference in src/** outside files/lines guarded by `import.meta.env.DEV` or `MODE === 'test'` (use the existing allowlist of probe sites) fails with file:line. No build needed. Files: tools/ci/merge-queue*.ts or a new tools/ci/tte-hook-guard.ts, tests/repo/. No src/core.

Done: tools/ci/tte-hook-guard.ts (static scan, file:line), tests/repo/tte-hook-guard.test.ts, wired into the merge-queue cheap check as a src/ ratchet test (RATCHET_TESTS_BY_PATH).
