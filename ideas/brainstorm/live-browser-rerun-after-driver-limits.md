---
status: idea
added: 2026-11-28
---

# Rerun online:live-browser on the PC or a quiet Mac with the driver-limits fix

Follow-up to [live-browser-match-stalls](../brainstorm/live-browser-match-stalls.md). Online matches now use `driverLimits(true)` (1000 ms frame cap, 50 ticks per frame) instead of the offline 250 ms / 5 ticks, which bounded a starved page to about 7 ticks/s (arithmetic).

- Run `pnpm online:live-browser` (needs `TTE_RELAY_URL` in the env; never print it; at most 150 client frames/s, one run at a time, headless) on the PC or a quiet Mac. Repeat at least 4 times; compare duration (nominal 6 s), receive gaps, "Connection lost" count and mirrored end lines with the 2026-11-26 numbers (22 to 58 s, 2 of 4 passes).
- Also log `session.status` and ticks stepped per second in the probe to tell a render-bound stall from a relay stall.
- If still slow at normal fps, the cause is not the driver cap; look at the relay frame cadence next.

Shipped (2026-11-28, live-browser-tick-log): the probe now prints one line per page per second with session status, tick and ticks stepped (`tickLine` in tools/live-browser-match-lib.ts, unit-tested, address-free). The reruns themselves are still owed.
