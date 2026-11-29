---
status: done
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Show the opponent win quote in the real results flow

Follow-up to sf-win-quotes (done). `resultsView` now accepts `opponent` and `winQuote` picks an `OPPONENT_QUOTES` line, but no production code passes it: `setPendingResult` is only called from tests, and `src/game/app/flow.ts` builds a `MatchReport` with no opponent field.

- Add the losing lead hero's display name to the match report (from `setup.p2[0].character`, mapped slug to display name; `OPPONENT_QUOTES` keys are `winner>loser` display names).
- Show it from flow so a real match end displays the opponent line; one dom test plus one e2e or screenshot of the results screen.
- Still open from sf-win-quotes: the localisation table.

Shipped 2026-11-28: `AppFlow` (src/game/app/flow.ts) keeps the lead opponent's display name (`ui.opponents[0].characterName`) and its results screen shows a `winQuote` line on victory (opponent-keyed when a rival line exists). The localisation table is now `ideas/brainstorm/win-quotes-localisation.md`. Note: this uses a flow-local field rather than a `MatchReport` field, so `src/core` is untouched. The flow screen overrides the `results.ts` victory route, which `setPendingResult` still only feeds from tests.
