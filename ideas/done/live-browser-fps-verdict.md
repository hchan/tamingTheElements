---
status: done
added: 2026-11-28
size: S
---

# Live browser harness: report fps and a "rig too slow" verdict

From live-browser-match-stalls: the sim is capped at 5 ticks per frame, so a page under about 10 fps cannot hold 50 ticks/s and the relay times it out. `tools/live-browser-match.ts` should count rAF frames per page (it already samples them), print fps, and when either page is under about 12 fps (estimate) end with "rig too slow, not a transport failure" (exit 3) instead of 1. Test the verdict function in `tests/repo/live-browser-match.test.ts`.

Done: fpsVerdict in tools/live-browser-match-lib.ts, tested in tests/repo/live-browser-match.test.ts.
