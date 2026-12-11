---
status: done
added: 2026-12-08
sim: no
size: S
---

# No console.log in src guard

Add `tests/repo/no-console-log-in-src.test.ts`: scans `src/` (tests included) with `readdirSync(dir, { recursive: true })` for `console.log(` in .ts files and fails listing offenders. Green today.
