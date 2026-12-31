---
status: done
added: 2026-12-31
priority: high
class: bug
---

# Online: the result screen turned into "The online service had a problem"

## Outcome

Two ways the finished match kept sending its frames to a service that no longer had us in a match, which answers with a closing error:

- The result answer was lost with the link: after a redial that did not resume, RESULT was still re-sent. The client now forgets the match
  (ends the transport, drops the RESULT poll). Test: src/game/app/online-result-lost-ack.dom.test.ts.
- A checkpoint HASH still waiting its turn went out after Play again had sent the queue frame. `sendHash` is now silent once the match is
  ended. Test: src/game/app/online-late-hash.dom.test.ts.
