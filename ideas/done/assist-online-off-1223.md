---
status: done
priority: low
added: 2026-12-23
---

# Online never turns on assists in v1

## Problem

docs/FUN-DESIGN.md 2.31b says Online never sets yAssist in v1, but `onlineSetup` inherited the `assistOn = ASSIST_ENABLED` default of `arcadeSetup`, so the future go-live flip would silently turn assists on online (a desync/handshake risk).

## Proposed fix

`onlineSetup` passes `assistOn = false` explicitly.

## Test

src/game/app/online-pick-assist.test.ts: with `ASSIST_ENABLED` mocked true the online setup has no yAssist and no roster `assist` key; with the real flag it is unchanged.

## Outcome

Done: `onlineSetup` passes `false` for assists. Test: src/game/app/online-pick-assist.test.ts (fails on old main, passes now).
