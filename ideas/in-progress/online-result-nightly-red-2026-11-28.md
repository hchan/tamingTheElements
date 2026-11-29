---
status: in-progress
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# online-result.spec.ts red in the 2026-11-28 nightly (all 8 tests)

Cause: a code regression already fixed on main after the tested sha, not a relay outage. The night tested 3131139 (committed 2026-11-27 22:58 -0700). All 8 tests failed in `pickAndReady` (spec line 157, `#quickLeave` expected hidden while the round menu is closed). The live-match layout showed the lobby intro and Chat setting row and the controls were not folded away; ba109630b (2026-11-28 14:09) and 4355c05a8 (14:28) hide `.onlineIntro` and `#quickChatSetting` while `.onlineLive` and are not ancestors of 3131139.

Evidence: `pnpm e2e -- tests/e2e/online-result.spec.ts` on main ca276d56f: 8 passed (PC short lane, job 20261129-010746-short-ba1015). Repeat runs recorded in the commit report.

Do not add these tests to known-red.json: they pass on main. Next night's full run is the confirmation; if still red, reopen.

Follow-up (nit): `nightly:fix` for this night ended `blocked: claude failed (exit 1)` with the online-result rows left as "unfixed"; the stale-night case (a fix already on main) could be detected by re-running the failing spec on current main before spending a fix round.
