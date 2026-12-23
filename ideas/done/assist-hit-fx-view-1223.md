---
status: done
added: 2026-12-23
sim: no
size: S
priority: medium
---

# Assist call-out and hit flash in event-fx (view)

Parent: [mvc-assist-sim-chain](../brainstorm/mvc-assist-sim-chain.md).

Show a short "ASSIST" banner when the `assistCalled` sim event arrives (src/game/fx/event-fx.ts, through the existing `banner` sink call, text only so reduced motion keeps it as a static label). The assistant (the event's `assistant` id) gets a brief flash on call and when an `assistEnded` with reason hit arrives; reduced motion holds no frames. Dark in practice: the events only fire under the `yAssist` knob.

Owed when the flag flips: a real-game screenshot of the call-out.

## Outcome

Shipped: `assistCalled` gives an ASSIST banner and an assistant flash; test in src/game/fx/event-fx.test.ts (EventFx assist call-out).
