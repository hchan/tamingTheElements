---
status: done
added: 2026-12-21
priority: high
---

# Step the arcade-weather e2e deterministically (e2e-30min-arcade-weather-step-1221)

tests/e2e/arcade-weather.spec.ts was already on `?manual=1` with `arena.step`; the 8 `expect.poll` calls are the first-pass
polls of `weather()` (instant when it passes) and four `heard()` polls on the live region.

## Outcome

No spec change landed. Measured on the PC (sha 95fb7d8): 3 tests, 14.5 s + 14.8 s + 10.6 s, 52 s wall. A timestamped run showed the
cost is not the sim: the four `heard()` polls wait 2.9 to 3.9 s each because the Announcer spaces polite lines 1.5 s apart in real
time (`minGapMs`, src/game/a11y/announcer.ts), plus about 6 s of per-test fixture overhead and boot. Tried: one rendered frame instead
of two in `weather()` (no gain, 57.8 s, noise) and moving the polls to the end of test 1 (red: the Announcer drops the queued
Sandstorm line, "live region speaks the enemy Sandstorm line"). Both reverted. The remaining win needs a test-only way to set the
Announcer gap (filed: ideas/brainstorm/announcer-min-gap-test-flag-1221.md).
