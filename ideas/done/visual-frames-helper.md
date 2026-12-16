---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Use the shared frames helper in visual specs

tests/visual specs inlined the two-frame rAF wait 11 times (capture-arcade 9, stills, ability-audit). They now import `frames` from
`tests/e2e/support/wait.ts`, and tests/repo/e2e-inline-raf-guard.test.ts also scans tests/visual (no allowlist). The visual specs were
not run (run by hand with `pnpm visual:capture`, `visual:stills`, `visual:abilities`).
