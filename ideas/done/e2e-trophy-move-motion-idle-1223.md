---
status: done
priority: low
added: 2026-12-23
---

# Unit tests for smooth-movement, idle-motif and board-toggle e2e assertions

## Problem

Four e2e specs (smooth-movement, idle-motif, board-toggle, chat-screenshot) pin logic that has unit-level homes. The owner goal is a full e2e run under 30 min.

## Proposed fix

Map every assertion to a unit test (new or existing) or label it page-level; a later WP deletes the specs. No spec was edited here.

## Test

New: src/game/views/idle-motif.test.ts (peaks block), src/game/app/online-chat-view.dom.test.ts (dock/opponent-line test). Failing-first checked by mutating idle-motif.ts (0.8 to 0.7, 1.2 to 1.1, sway amplitude 1.5 to 1.2) and online-chat-view.ts (line class): 3 new tests failed, sources restored.

## Outcome

| spec:line | unit test / status |
|---|---|
| smooth-movement.spec.ts:49-60 (super freeze: monotonic, still while held, frozen run long) | src/game/loop/hold-lerp.test.ts:51-60 (`a %i tick freeze neither replays nor jumps`, monotone + one distinct value while frozen) and :150 property test |
| smooth-movement.spec.ts:64-73 (hit-stop monotonic, still while held) | same tests; hit-stop is the same game-clock hold (dG 0) HoldLerp handles. The post-charge Arcade push-apart step back is sim behaviour, page-level, no unit equivalent |
| smooth-movement.spec.ts sweepDrawn through the real draw path (character-view drawnX) | page-level, no unit equivalent; src/game/loop/hold-lerp.test.ts covers the lerp weight, arena-draw is Phaser-bound |
| idle-motif.spec.ts:36-43 treenoc motif sway, rot > 0.1 and <= 1.5 | src/game/views/idle-motif.test.ts (new, "treenoc and sindarosa resolve..." and "sway swings the full 1.5 degrees"); bound <= 1.5 also :41-52 existing |
| idle-motif.spec.ts:46-58 sindarosa wingFlex rot > 0.05, rot and lift <= 1.5 | idle-motif.test.ts new "wingFlex rocks +-0.8..."; bounds existing in "amplitude bounds" |
| idle-motif.spec.ts:60-80 walking hero has no motif | idle-motif.test.ts:9-20 (fade by 400 ms) and "while walking (stand 0)" |
| idle-motif.spec.ts:83-90 reduced motion, rot and oy 0 | idle-motif.test.ts "under reduced motion" |
| board-toggle.spec.ts:13-16 toggle visible, check, Start | src/ui/screens/board-toggle.dom.test.ts (visible, flips on click, carries board in PickValues) |
| board-toggle.spec.ts:18-23 Board scene up, canvas shot > 2000 bytes | src/game/app/board-route-screens.dom.test.ts:54 (ticked Board starts the Board); canvas pixels are page-level, covered by tests/e2e/board-move-to-fight.spec.ts |
| board-toggle.spec.ts:25-28 Escape returns to menu, hash #main | src/game/app/board-route-screens.dom.test.ts:63 (navigate('main')) |
| chat-screenshot.spec.ts dock visible, panel opens, 4 emote buttons visible | src/game/app/online-chat-view.dom.test.ts (new dock/panel test) and src/game/app/chat-emote-row.dom.test.ts:35 |
| chat-screenshot.spec.ts emote click reaches opponent as .chat-line.chat-opponent | chat-emote-row.dom.test.ts:43 (click sends) and online-chat-view.dom.test.ts new (opponent class); relay delivery in src/game/net/ws/chat-emotes.test.ts |
| chat-screenshot.spec.ts live relay match, screenshots, no page errors | page-level, no unit equivalent (screenshot-only; no surviving journey spec) |

Deletable now: smooth-movement.spec.ts (apart from the page-level draw path and push-apart), idle-motif.spec.ts, board-toggle.spec.ts (board-move-to-fight keeps the canvas check), chat-screenshot.spec.ts (screenshot-only).
