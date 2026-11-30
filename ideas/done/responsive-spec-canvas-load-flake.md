---
status: done
added: 2026-11-29
---

sim: no | size: S

# responsive-spec-canvas-load-flake

tests/e2e/responsive.spec.ts:86 (1280x720 canvas, `toPass` with a 10 s timeout) went red once under load in a full-lane run, after the help-link fix. Not yet reproduced. Plan: repeat the spec under load before and after, then raise the timeout or wait on `__TTE__.settled()` instead of polling; record in known-red.json if it stays flaky.
