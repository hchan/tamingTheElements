---
status: done
priority: medium
added: 2026-12-17
---

# UI forbidden-word tests A

Three new tests pin the player-facing words (Classic, Arcade, ruleset, Capture never shown) using `FORBIDDEN_WORDS_RE` from `@ui/forbidden-words-testkit`:

- `src/ui/screens/race-words.test.ts`: every roster hero's `raceRows`, plus the Snag row for a hero with an `ARCADE_SNAG_SLOT` entry.
- `src/ui/screens/character-details-words.test.ts`: `descriptionLines` for every ability at levels 1..20, and `elementRelations` for every wheel element.
- `src/ui/screens/main-menu-words.test.ts`: the five menu labels, label/sub words and `ABOUT_LINES`.

Each was shown red under a hand mutation (SNAG_NAME = 'Capture', label 'Arcade', about line 'Classic', CAPTURE_TEXT 'Capture an opponent'), then reverted.
