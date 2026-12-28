---
status: idea
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The e2e server tests no longer time out when another test takes their port

## Goal

`tests/repo/e2e-server.test.ts` test B failed again ("timed out waiting for: port answers" after 60 s) and stopped an unrelated merge.
Suspected cause, not proven: `launch()` picks a free port, closes it, and the server binds it a second or more later. If another
process takes it in between, `startHoldFront` rejects, the server exits, and the test waits 60 s for an answer that cannot come.
Find the cause, then make the tests start on another port when theirs was taken, and make a timeout or an early exit print the
server's log at once.

## Files

- `tests/repo/e2e-server.test.ts`

## Progress

- OPEN slice: prove the cause by holding the port, then fix the test helper.
