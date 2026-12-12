---
status: done
added: 2026-12-11
priority: high
sim: no
---

# Nightly push: gate:commit red on a stale tested sha is not a code red

Measured: the nightly pushes of 2026-12-10 and 2026-12-11 (09:00 local runs) both failed with blocker "gate:commit failed on the tested commit". The tested commit was the last green full run c83d951, 393 first-parent commits behind main (gate warned "limit 20, continuing because TTE_GATE_ALLOW_STALE=1"). gate:commit failed in 2 s on lint only (no-floating-promises in src/game/audio/arcade-audio-cues.test.ts:41 and arcade-audio-testkit.ts:82). Main fixed that in 5f212333b and eslint on main is clean, so the red was an old-sha artefact. The same generic blocker text appeared two nights running.

Fix: a gate:commit red on a tested sha more than MAX_FORK_BEHIND (20) first-parent commits behind main is recorded as `stale-tested-sha` with a blocker naming the sha and the distance, so it is not read as a code red. Pure helper `tools/ci/nightly-stale-tested.ts` plus a one-call hook in `pushCleanNight`.

## Outcome

Already on main in another form: nightly-push.ts `stale-target` (ebde75fef, 1f66ba1b6) names the sha and failing rule and switches to the newest PC gate:commit green. No code ported.
