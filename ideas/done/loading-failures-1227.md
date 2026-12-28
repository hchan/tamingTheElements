---
status: done
added: 2026-12-27
priority: high
size: small
sim: no
class: bug
---
# A player who meets a loading failure can get back into the fight with one click and keeps the chosen heroes

## Goal

Find which real conditions show "Part of the game did not load" or otherwise stop a fight from opening, and fix only faults a player would notice.

## Files

- `src/ui/screens/kept-pick.ts`
- `src/game/platform/reload-advice.ts`
- `src/ui/screens/kept-pick.dom.test.ts`

## Progress

- Probe run for the failure cases (test build, Chromium 158 on the PC).
- Fixed the one fault found: "Reload page" lost the chosen heroes.

## Outcome

Fixed: the game's own "Reload page" button now carries the Versus and World Tour picks over the reload (session storage, read back once). Test: `src/ui/screens/kept-pick.dom.test.ts` (failed before the fix). A browser run then showed the same picks after Reload page and one Fight click reaching the arena. The fight also fits the window with the failure banner up (measured after 2 s).

Seen in the browser:

- A code chunk dropped once shows the error page. In Chromium 158, Back to menu and Fight again also works without a reload. A dropped fight view file starts the fight under a banner.
- A chunk 30 s late shows "Loading..." with a Back link, then the arena. No error page.
- A chunk answering 404 (new deploy) shows the same error page, and Reload page recovers.
- A picture dropped once is retried, a slow picture shows Back to menu after 4 s, dropped sounds do not stop the fight.
- Offline shows the "connection is down" wording, and the game works again once back online (with Reload page from the error page).

Unproven or left as is:

- The cause of the original failure (tester-mode spec, 2026-12-27 full run) is still unknown. One dropped or refused code request produces exactly that page. The nightly server logs show no preview server restart.
- Firefox and Safari were not tried. They may remember a failed import, in which case only Reload page recovers.
- Reloading with F5 or the browser button still starts the picker fresh.
- A fighter picture that fails twice was not reached in the browser.
- The banner from a failed menu screen stays up after the connection returns. It can be dismissed.
