---
status: done
class: bug
added: 2026-12-28
priority: medium
size: small
sim: no
---
# The e2e server tests start on another port when theirs was taken, and a failed wait prints the server's log

## Goal

`tests/repo/e2e-server.test.ts` test B failed again ("timed out waiting for: port answers" after 60 s) and stopped an unrelated merge.
Suspected cause, not proven: `launch()` picks a free port, closes it, and the server binds it a second or more later. If another
process takes it in between, `startHoldFront` rejects, the server exits, and the test waits 60 s for an answer that cannot come.
Find the cause, then make the tests start on another port when theirs was taken, and make a timeout or an early exit print the
server's log at once.

## Files

- `tests/repo/e2e-server.test.ts`

## Outcome

Test path: `tests/repo/e2e-server.test.ts`, the cases under `e2e-server test helper`.

What is proven: with another listener holding the picked port, the unchanged test B failed with the same message after 60 s. The
server had exited with code 2 and its log ended at `build ok`. Whether that is what happened in the 2026-12-28 failure is not
proven, because that run kept neither the server's log nor its exit code.

The test helper now waits until the server's front owns the port, and picks another port (three picks at most) only when the
server exited with code 2 and said `listen EADDRINUSE` for that port. A test that names its port is not retried. A wait that
times out, or that needs a server which has exited, prints the exit code, the log and the error output.

Runs of this file alone on the Mac at load about 24 to 30: before the change 5 of 5 passed (15 tests), so the original failure
never reproduced by repetition; after it 10 of 10 passed (19 tests). With the retry switched off, the two taken-port cases fail.

Not changed, `tools/ci/e2e-server.ts`: a failed listen on the public port is written to the error output only, not to the server
log. The internal port is also picked before the public one is bound, so the two could be equal (read in the code, never seen).

## Progress

- DONE slice: held the port to show the failure, then fixed the test helper.
