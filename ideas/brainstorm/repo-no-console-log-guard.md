---
status: idea
priority: low
added: 2026-12-14
sim: no
size: S
---

# repo-no-console-log-guard

Goal: eslint.config.js sets no-console off (line 192); src only uses console.debug in 5 fx files (graceful-fallback notes). Guard that src non-test code has no console.log, with console.debug/warn/error allowed.

Files: tests/repo/no-console-log.test.ts

Test: scan src non-test ts for console.log.

Acceptance: passes on main; sample flagged.
