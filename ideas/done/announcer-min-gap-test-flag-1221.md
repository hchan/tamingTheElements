---
status: done
added: 2026-12-21
priority: high
---

# Test-only flag for the Announcer line gap (announcer-min-gap-test-flag-1221)

The Announcer keeps 1.5 s between polite lines (`minGapMs`, default 1500, src/game/a11y/announcer.ts), so e2e specs that wait on
the live region wall-clock about 3 s per line (tests/e2e/arcade-weather.spec.ts: four polls, about 10 s of a 52 s run). Add a
`?ff`-style test-build flag (dev/test builds only) that passes a small `minGapMs`, then lower those poll waits. Keep a unit test on
the default of 1500. Also check why queued weather lines are dropped (deferring the polls lost the Sandstorm line).

## Outcome

Added `?ff=fastAnnounce` (dev and test builds only): `announcerOptionsFor(search, devOrTest)` in src/game/a11y/announcer.ts returns
`{ minGapMs: 50 }` (`FAST_ANNOUNCE_GAP_MS`), wired in src/game/scenes/arena-input.ts. Production and no flag keep 1500 ms. Tests:
src/game/a11y/announcer-limits.test.ts (existing "keeps a 1500 ms gap" default pin, plus the flag on in dev/test, ignored when
`devOrTest` is false, and the small gap speaks the next line). tests/e2e/arcade-weather.spec.ts passes the flag on both entry URLs.

Measured on the PC, short lane (spec file, 3 tests, 1 worker). Baseline, sha 36ee95b before the spec change: 56.8 s wall (17.3 / 15.1 / 12.2 s).
After: 47.1 s (17% faster; 11.x / 14.x / 10.8 s), 48.6 s (14.4%; 11.1 / 14.0 / 11.3 s), 45.8 s (19.4%; 9.5 / 13.1 / 11.5 s). Mean 47.2 s, 17% faster.
The Rain/Sandstorm test dropped from 17.3 s to 9.5-11.1 s; the reduced-motion test has no announcer wait and is unchanged noise.
The second and third runs used `TTE_E2E_VIA_QUEUE=0` and ended exit 99 (sha unknown, no status.json fetched) although all tests passed; one of the
three is under the 15% bar, so the gain is about 17%, not a clean 15% on every run.
- e2e ran on: PC (queue job raw-20261221-114354-short-a26c27, short lane, sha a0f4d7c = snapshot of HEAD 8006dbb) -> exit 0
- e2e ran on: PC (job 20261221-114502-short-b619a4, short lane, sha unknown) -> exit 99, 3 passed
- e2e ran on: PC (job 20261221-114622-short-883a60, short lane, sha unknown) -> exit 99, 3 passed
- baseline: PC (queue job raw-20261221-114156-short-09c43c, sha 1d51ebf = snapshot of HEAD 36ee95b) -> exit 0

Why the Sandstorm line was lost when the polls moved later: not a bug. In manual stepping the sim runs hundreds of ticks in
milliseconds of wall time, so the events (Rain, Sandstorm, Eclipse calls, gem and elemental lines) reach `say()` inside one 1.5 s gap. Lines
arriving inside the gap queue, and `maxQueue` is 3: over the cap the Announcer drops trap chatter first, otherwise the OLDEST waiting line, so the earlier
Sandstorm line is evicted by newer ones. In a real match lines come seconds apart, the queue rarely holds 3, and dropping the oldest is the
intended behaviour (a death or defeat outranks chatter; important lines fold the queue in). No player-facing fix, so no code change; the spec polls right after each cast.
