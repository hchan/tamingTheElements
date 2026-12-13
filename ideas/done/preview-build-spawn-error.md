---
status: done
added: 2026-12-13
priority: low
---

# preview-server build failure drops the spawn error

`startPreview` ran `spawnSync('corepack', ...)` and only reported `status`; a missing corepack (ENOENT) or a signal kill gave
`vite build failed (status null)`. Fixed with the pure `describeBuildFailure` helper in `tests/e2e/support/preview-server.ts`,
which adds the signal and `error.message`; tested in `tests/repo/e2e-preview-server.test.ts`.
