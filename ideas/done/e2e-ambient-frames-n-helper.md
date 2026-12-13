---
status: done
added: 2026-12-13
priority: low
---

# Shared `framesN` helper for the ambient e2e specs

`ambient-overlays.spec.ts`, `ambient-overlays-stages.spec.ts` and `ambient-weather.spec.ts` each defined a local
`frames(page, n)` that inlined an N-frame `requestAnimationFrame` wait. Added `framesN(page, n)` to
`tests/e2e/support/wait.ts` (same style as `frames`), migrated the three specs, and taught
`tests/repo/e2e-inline-raf-guard.test.ts` to flag the N-frame inline form too (the three specs were never on its allowlist, so no entries were removed).
