---
date: 2026-12-29
report: "Online with rollback, the BREAK FREE call-out of a remote hero was often missing, and a run start a rollback moved played the dash sound twice"
cause: "BREAK FREE was guessed from the present view and dropped when the batch held the stun's end, which a re-simulated batch does; `runStarted` was not a one-off (idea [rollback-run-stun-break-1229](../../ideas/done/rollback-run-stun-break-1229.md))"
test: "`src/game/app/online-run-rollback.test.ts`, `src/game/net/play-once.test.ts`"
screenshot: "none"
---

Found by a headless rollback check (not owner-reported). The sim now marks the `runStarted` that ended a stun (`broke`); rules,
state hashes and SIM_VERSION are unchanged.
