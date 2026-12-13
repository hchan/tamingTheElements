---
status: done
added: 2026-12-13
priority: low
---

# Migrate the remaining inline N-frame rAF waits to framesN

light-cycle, weather-d5-badge and weather-particles specs each inlined the N-frame rAF wait. They now wrap `framesN` from
`tests/e2e/support/wait.ts` (keeping their local default frame counts) and are removed from the allowlist in
`tests/repo/e2e-inline-raf-guard.test.ts`.
