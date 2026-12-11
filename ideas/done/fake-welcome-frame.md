---
status: done
sim: no
size: S
added: 2026-12-08
---

# fakeWelcome helper

The raw WELCOME bytes `Uint8Array.of(0x02, ver, 0, 0, 0, 1, 0, caps, 0)` were hard-coded in lobby-private.test.ts, lobby-state.test.ts and
app/lobby-link-testkit.ts. Add `fakeWelcome(caps, ver)` to `src/game/net/ws/fake-lobby-relay.ts`, use it in all three, and test the decode.
Acceptance: `grep -rn "Uint8Array.of(0x02" src/game` returns only fake-lobby-relay.ts.
