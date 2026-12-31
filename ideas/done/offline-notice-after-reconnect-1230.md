---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# A load-failure notice stops saying the connection is down once it is back

## Goal

A notice raised while offline kept the words "Your connection is down" after the browser was online again.

## Files

- `src/game/app/notice-banner.ts`
- `src/game/app/notice-banner.dom.test.ts`

## Outcome

Fixed: on the browser's `online` event the banner words its notices again, so they read "Reload the page." and keep the Reload page button. The banner still stays up until dismissed, as noted in loading-failures-1227. Test: `src/game/app/notice-banner.dom.test.ts` (failed before the fix).
