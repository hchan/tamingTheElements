---
status: done
added: 2026-11-12
---

Status (2026-11-27 triage): text quotes on results screens shipped; remaining: victory pose and portraits, quotes keyed by opponent, localisation table.

# Win quotes and portraits

Source of the idea: Street Fighter II / Marvel vs Capcom. Each hero has two or three win quotes and a victory pose; the loser reacts. Text only first; data in the character text table (`CHARACTER_TEXT`). Localisation-ready.
Progress 2026-11-13: view-only text quotes on the results screens (src/ui/screens/win-quotes.ts, 2-3 per hero, picked by a stable hash of hero and XP; the loser gets a reaction line). Still open: victory pose/portraits, quotes keyed by the opponent, localisation table.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): 8b3aaaf7f shipped win quotes on result screens. Remains: victory pose/portraits, opponent-keyed quotes, localisation table.

Shipped (2026-11-28, win-quotes-results): ResultsContext takes an optional `opponent` display name and resultsView passes it to winQuote, so OPPONENT_QUOTES lines show on the results screen. Still unwired in production: nothing outside tests calls setPendingResult yet, and the MatchReport carries no opponent. Not done: victory pose/portraits, localisation table.
