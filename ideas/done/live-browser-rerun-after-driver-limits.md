---
status: done
added: 2026-11-28
priority: medium
blocked-by: a session with TTE_RELAY_URL set and Mac load1 under 5
---

# Rerun online:live-browser on the PC or a quiet Mac with the driver-limits fix

Follow-up to [live-browser-match-stalls](../done/live-browser-match-stalls.md). Online matches now use `driverLimits(true)` (1000 ms frame cap, 50 ticks per frame) instead of the offline 250 ms / 5 ticks, which bounded a starved page to about 7 ticks/s (arithmetic).

- Run `pnpm online:live-browser` (needs `TTE_RELAY_URL` in the env; never print it; at most 150 client frames/s, one run at a time, headless) on the PC or a quiet Mac. Repeat at least 4 times; compare duration (nominal 6 s), receive gaps, "Connection lost" count and mirrored end lines with the 2026-11-26 numbers (22 to 58 s, 2 of 4 passes).
- Also log `session.status` and ticks stepped per second in the probe to tell a render-bound stall from a relay stall.
- If still slow at normal fps, the cause is not the driver cap; look at the relay frame cadence next.

Shipped (2026-11-28, live-browser-tick-log): the probe now prints one line per page per second with session status, tick and ticks stepped (`tickLine` in tools/live-browser-match-lib.ts, unit-tested, address-free). The reruns themselves are still owed.

Attempt 2026-11-29 (builder): blocked. `TTE_RELAY_URL` is unset in the builder environment, so no live run was made (multiplayer-loop rules 4 and 5: address from env only, never invented). Nothing offline is left to build: the tick-line probe already shipped. Rerun is owed by a session with `TTE_RELAY_URL` set: `pnpm online:live-browser` 4 or more times, one at a time, headless, then compare duration, gaps, "Connection lost" count and tick lines with the 2026-11-26 numbers.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- DONE slice: the live browser rerun itself, 4 runs on 2026-12-19, 4 of 4 passed (table below).
- DONE slice: the fps verdict (`fpsVerdict` in tools/live-browser-match-lib.ts, see [live-browser-fps-verdict](../done/live-browser-fps-verdict.md)).
- NOT DONE slice, 12-run bar: not run, declined 2026-12-27 (see Outcome).

## Rerun 2026-12-19

4 runs of `pnpm online:live-browser` on the Mac (headless, one at a time, default 150 frames/s limits, address from env, none printed). Mac load1 was 17.8 to 20.3 during the runs (measurement, `uptime`), so this was not a quiet Mac. Duration is the total tool time; "match" is from "arenas running" to "ended" (matchmaking took 8 to 14 s of the total). All numbers are measurements.

| Run | Total | Match | Result | fps A / B | Longest receive gap A / B | "Connection lost" | Mirrored end lines | Ticks stepped/s (median, max) |
|-----|-------|-------|--------|-----------|---------------------------|-------------------|--------------------|-------------------------------|
| 1 | 40.7 s | 25.0 s | pass | 6.9 / 6.8 | 3281 / 3102 ms | 0 | identical ("draw", tick 300) | 9, 52 |
| 2 | 27.7 s | 18.3 s | pass | 7.1 / 6.7 | 2423 / 2275 ms | 0 | identical | 21, 52 |
| 3 | 30.5 s | 20.7 s | pass | 5.4 / 5.4 | 3039 / 3587 ms | 0 | identical | 21, 52 |
| 4 | 27.6 s | 17.6 s | pass | 6.8 / 6.9 | 2303 / 3055 ms | 0 | identical | 25, 52 |

Against 2026-11-26 (22 to 58 s, 2 of 4 passes): 4 of 4 pass, no connection loss, matches complete in 18 to 25 s of match time, so the stalls are gone but none is near the 6 s nominal.

Verdict (measurement-based reading): render-bound, not a relay stall. Page fps was 5.4 to 7.1 against the 12 fps verdict threshold, ticks stepped per second arrive in bursts of 26 or 52 (the 50-ticks-per-frame cap catching up after slow frames) with 0/s on the frames between, and the clients sent a steady 17 to 18 frames/s mean (peak 127/s total of the 150/s grant), so the relay kept cadence. SwiftShader at load1 near 20 explains the slow frames.

## Next step (2026-12-24)

Run `pnpm online:live-browser` 12 times, one at a time, headless, on the Mac while load1 is under 5 (overnight), with `TTE_RELAY_URL` from the environment only. Record pass count, fps and receive gaps here. 12 of 12 passing closes the file; a failure is recorded here with its fps and the file is closed as declined. The tool has no PC route today, so a PC run is not part of this step. This needs a session that has the variable set, so it is not a builder brief.

## Outcome

Declined on 2026-12-27. The rerun this idea asked for was made; the stricter 12-run bar added later was not.

- Proven: 4 of 4 `pnpm online:live-browser` runs passed on 2026-12-19 with no "Connection lost" and identical end lines (table above). The Mac was loaded, matches took 18 to 25 s against 6 s nominal, and the reading was slow rendering, not a relay stall.
- Not proven: 12 of 12 on a quiet Mac, a run at normal frame rate, and any live run after later online changes (for example the 30 s slow-loader wait, 44d36f89f).
- Why not now: it needs a session with the relay address, which the builders do not have.
- What a player loses: nothing known. An online stall that only a live run would show could go unnoticed.
