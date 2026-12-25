---
status: done
added: 2026-12-24
priority: medium
sim: no
size: S
class: bug
---

# online-fight-overlay-and-connection-words-1224

Four things an earlier check of the Online screens found and left:

1. At 1280x720 in an online fight the link-quality line covers a hero status chip. It must cover no status chip, life or
   meter panel for either player, at 1280x720 and 1920x1080, with the largest Display Size too.
2. "Could not reach the online service" is also shown after a reconnect that was not resumed.
3. "Service is busy" can also mean the player is already queued.
4. The queue time when the service sends 0xFFFF (unknown) must not be a nonsense number.

Acceptance: each wrong claim is fixed with a unit or dom test seen failing first; before and after screenshots of a real
online fight.

## Outcome

1. The panel's fixed `--panel-drop: max(46px, 12vh)` put the link line over the status chip row and Leave over the
   intro nameplate at 1280x720. `src/ui/styles/online-screen.css` now places the panel from the canvas height and the
   Display Size, below the longest chip stack. Test: `tests/repo/online-live-panel-clears-hud-css.test.ts`.
2. A redial the relay could not resume said "Could not reach the online service". It now has its own failure
   (`match-lost`) and sentence. A failed first connect and a spent reconnect budget keep the old sentence, which is true
   there. Test: `src/game/app/online-quick-truth.dom.test.ts`.
3. The relay sends one code (5) both for "already queued or playing" and for a full queue, so the client cannot tell them
   apart; the sentence now covers both. Code 8 (service full) still says the service is busy. Test:
   `src/game/app/online-quick-model.test.ts`.
4. A wait of 0xFFFF showed "1092:15"; it now shows no time. Tests: `src/game/app/online-quick-model.test.ts`,
   `src/game/app/online-quick-truth.dom.test.ts`.

Screenshots of a real two-page online fight (local test relay, PC), before and after: `.scratch/ofo-shots/before-1280x720-largest.png`,
`.scratch/ofo-shots/after-1280x720-largest.png`, `.scratch/ofo-shots/after-1920x1080-largest.png`,
`.scratch/ofo-shots/after-1280x720-smallest.png`.
