---
status: done
added: 2026-11-29
---

# Online quick: closed-after-end dom case

sim: no | size: small | blocked-by: none

In src/game/app/online-quick-relay.dom.test.ts (describe at ~130-143) add: forfeit, serve a peer-gone frame, close the socket; expect the line still reads CONNECTION_LOST_TEXT, #quickFailure hidden, #quickBack shown, no new queue frame. Mirrors tests/e2e/online-result.spec.ts:277-296. Fails without the state==='ended' early break at online-quick.ts:313.

Details and line numbers: planner notes in the s-slices-5 plan (lead 2). Do not touch tools/ci/*.json, src/core, docs/REPO-MAP.md. Acceptance: new tests fail without the code they pin, typecheck, eslint of changed files, depcruise.
