---
status: done
added: 2026-12-13
priority: low
---

# Splash-gen integrate writes atomically and validates argv

`tools/assets/splash-gen/integrate.ts` now has a `main(argv, deps)` seam: every webp goes through `writeAtomic` (converted to a scratch file first),
`splash.json` is written last, and any `-`-prefixed argument (including `--help`) or a wrong argument count exits 2 before any write.
Tests: `tests/repo/splash-integrate-atomic.test.ts`.
