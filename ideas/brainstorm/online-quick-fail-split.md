---
status: brainstorm
added: 2026-11-29
---

# Split online-quick failure plan into online-quick-fail.ts

sim: no | size: small | blocked-by: none

Move the decisions in showRest/failWith/tickOnce of src/game/app/online-quick.ts (rest/close/state mapping, reject state, seconds) into NEW src/game/app/online-quick-fail.ts: failurePlan(f) -> {rest, close, state, text}, restSeconds(leftMs), rejectState(reason). Tests: resting -> rest true; network, bad-response, not-configured -> close; update -> close; rejectState('simVersion')='update' else 'failed'; restSeconds(0)=1, 1001=2, 3000=3. Not online-quick-logic.ts.
