---
status: done
added: 2026-12-16
priority: medium
---

# known-red stale check for the 7 b6284cd entries (2026-12-16)

The nightly ran at b6284cd (2026-12-13), before several fixes. Checked each entry added by 918510d7d with `git log b6284cd..main` on the spec, the idea files in ideas/done, and .git/tte-gate/nightly-fix-report.md (all 7 were class flaky-on-retry). No e2e run (not needed).

| entry | verdict | evidence |
| --- | --- | --- |
| arcade-pan.spec.ts:59 far-apart zoom | fixed-on-main, entry removed | b44d9c77b settle poll 30 s, 56eb78fc0 diagnostics; 16c00045e records 35/35 green before and after |
| arcade-pan.spec.ts:171 KO punch | fixed-on-main, entry removed | eaa96c434 KO polls 30 s, describe timeout 180 s; same 35/35 record |
| playtest-replay.spec.ts:46 | fixed-on-main, entry removed | a063f0ed1 guards stepLive against the arena ending mid-loop (the undefined `stepLive` error text) |
| arcade-stage-floors.spec.ts:14 | still-plausible, kept | failure text is a burst of `net::ERR_NETWORK_CHANGED` console errors (PC network blip); no spec change; PC rerun green (0ca887558), not a fix |
| round-result.spec.ts:54 | still-plausible, kept | same ERR_NETWORK_CHANGED console errors; same rerun note |
| cutin.spec.ts:63 lavax | still-plausible, kept | arena-ready 30 s timeout at load1 15; rerun green (6a93d1aed), no fix; 19f4cb85e (mirror cut-in) is unrelated |
| roster24-pick.spec.ts:12 zephra | still-plausible, kept | same arena-ready timeout; rerun green, no fix |

Remaining 4 entries are load or network flakes with no code fix to link; the next full run on a sha after 918510d7d decides (known-red auto-close on a pass record).
