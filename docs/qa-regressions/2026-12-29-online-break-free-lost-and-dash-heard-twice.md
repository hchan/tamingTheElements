---
date: 2026-12-29
report: "Online with rollback, the BREAK FREE call-out of a remote hero was often missing, a run start a rollback moved played the dash sound twice, and the run trail could vanish while the hero still ran"
cause: "BREAK FREE was guessed from the present view and dropped when the batch held the stun's end, which a re-simulated batch does; `runStarted` was not a one-off; the trail followed start and end events, and a taken-back end is not followed by the start again (idea [rollback-run-stun-break-1229](../../ideas/done/rollback-run-stun-break-1229.md))"
test: "`src/game/app/online-run-rollback.test.ts`, `src/game/net/play-once.test.ts`, `src/game/fx/run-cue.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported). The sim now marks the `runStarted` that ended a stun (`broke`); rules,
state hashes and SIM_VERSION are unchanged.
