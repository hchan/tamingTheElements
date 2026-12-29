---
status: idea
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# The Training Ghost row dates a saved replay by the player's own calendar, not UTC

## Goal

Find and fix player-visible bugs for a computer set to another language, region, calendar or time zone. The game stays in English.

## Files

- `src/game/app/training-panel-model.ts`
- `src/game/app/ghost-label-local-day.test.ts`
- `src/game/app/training-panel-model.test.ts`
- `src/game/app/training-ghost-pick.test.ts`
- `src/game/app/training-panel-view.dom.test.ts`
- `tests/e2e/training-panel.spec.ts`

## Outcome

One bug: the Ghost row showed a replay's UTC date, so in the Americas an evening replay was dated tomorrow, and east of UTC an early one was dated yesterday. It now shows the local (Gregorian) day. Test: `src/game/app/ghost-label-local-day.test.ts` (all five cases fail on the old code). The older label tests pin TZ=UTC; the browser spec seeds noon UTC (not run here).

Checked, fine:

- No `toLocale*`, `localeCompare`, `navigator.language` or `<input type=number|date>` anywhere; the one `Intl` object is `ListFormat('en-GB')`. Casing uses the locale-free `toUpperCase`/`toLowerCase` (no Turkish dotted i), and the page is `lang="en"` for CSS uppercase.
- Numbers shown to players use `String`/`toFixed` (ASCII digits, decimal point); nothing shown is parsed back.
- Replay, desync report and save export file names are digits and ASCII only.
- Daily Challenge day and Ladder season are UTC on purpose (one challenge for everyone; `daily-challenge-pick.md`). They use `toISOString` (always Gregorian), so half-hour zones and daylight saving do not move them, the result line names the date, and a card left open redraws (`daily-card-new-day-1228`).

Left as is: the card says "today" for the UTC day and does not say when it changes (a wording choice, not a defect in the rule).
