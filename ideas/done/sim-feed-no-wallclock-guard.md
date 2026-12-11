---
status: done
added: 2026-12-08
sim: no
size: S
---

# Guard: no Date/Math.random in modules that feed the sim input stream

ESLint bans Date and Math.random only in src/core. src/game/net, loop, replay, input and platform/input feed or replay the sim input stream and have no guard. Add tests/repo/sim-feed-no-wallclock.test.ts (Math.random(, Date.now(, new Date( banned; performance.now allowed, injected clocks are deliberate; each dir must hold at least one file).
