# long-fn-quick-event-peer

status: done
sim: no
size: S
added: 2026-12-08

handleQuickEvent in src/game/app/online-quick-flow.ts is 74 lines vs a 70-line target. Move the 'peer' case into a module-level applyPeer(h, e). peerAction is already covered in online-quick-logic.test.ts.
