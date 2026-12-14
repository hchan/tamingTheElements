---
status: brainstorm
added: 2026-12-14
priority: high
---

# playtest-replay: `stepLive` undefined (full run b6284cd)

Full run on b6284cd (job raw-20261214-060829-full-7f501a): playtest-replay.spec.ts:46 fails with `page.evaluate: TypeError: Cannot read properties of undefined (reading 'stepLive')`. The recorded scripted playtest cannot call the live-step probe.

goal: find where `stepLive` is exposed on `__TTE__` (or the replay viewer), say whether a recent change renamed or hid it (spec drift) or the viewer no longer mounts it (regression), rerun once through the PC router, and fix or record it.
files: tests/e2e/playtest-replay.spec.ts; src/game or src/ui probe only if a real regression is found
test: pnpm e2e -- tests/e2e/playtest-replay.spec.ts via the PC router, before and after
acceptance: green on merged main, or recorded in tools/ci/known-red.json with cause and owner
sim: no
