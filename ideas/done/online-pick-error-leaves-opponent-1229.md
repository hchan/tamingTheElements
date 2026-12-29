---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# An error on the hero pick left the opponent waiting with no word

## Goal

A server error that ends one player's hero pick must tell the other player.

## Files

- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-pick-error.dom.test.ts`
- `docs/ONLINE-CLIENT.md`

## Outcome

Fixed. Test: `src/game/app/online-quick-pick-error.dom.test.ts` (both cases failed on the old code, with the fake service).
An error such as "internal" leaves the link up, so the service had nothing to tell the opponent, who stayed on the hero pick
(after Ready, only the 60 s "may have gone" line). The player with the error now says they leave, as on Back, and closes the
connection; "Try again" takes a new one. Not run against the real service or in a browser.
