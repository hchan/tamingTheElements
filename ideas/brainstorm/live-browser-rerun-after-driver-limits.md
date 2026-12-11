---
status: idea
added: 2026-11-28
priority: medium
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

- OPEN slice: the live browser rerun itself, blocked on TTE_RELAY_URL in the environment.
- OPEN slice, 12-run bar (Merged 2026-12-10: live-browser-run-on-pc): the fps verdict has shipped (`fpsVerdict` in tools/live-browser-match-lib.ts, see [live-browser-fps-verdict](../done/live-browser-fps-verdict.md)). The transport bar for the browser path is 12 runs on the GPU PC (hardware GL preferred) or a quiet Mac, headless, one at a time, with `TTE_RELAY_URL` from the env only. Record pass count, fps and receive gaps in live-browser-match-stalls.
