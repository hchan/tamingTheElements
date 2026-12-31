---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# Reload advice on a page follows the connection

## Goal

Lines that stay on a page (error page, failed page, Help's Board part, the gamepad part of Key Bindings) chose their offline advice once, when the failure happened. The notice banner missed a connection that dropped after it was raised.

## Files

- `src/game/platform/reload-advice.ts`
- `src/game/boot/error-screen.ts`
- `src/game/app/notice-banner.ts`
- `src/ui/router.ts`, `src/ui/screens/help.ts`, `src/ui/screens/key-bindings.ts`
- `src/game/app/offline-advice-follows.dom.test.ts`

## Outcome

Fixed: these lines are worded again on the browser's `online` and `offline` events. Test: `src/game/app/offline-advice-follows.dom.test.ts` (failed before the fix).
