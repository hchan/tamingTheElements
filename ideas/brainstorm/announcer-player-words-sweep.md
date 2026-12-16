---
status: idea
added: 2026-12-16
priority: medium
---

# Announcer player-words sweep

Nothing checked live-region announcer text for banned player words (only CANVAS_LABEL). `src/game/a11y/announcer-words.test.ts` loops every SimEventKind with team, winner, element, trap, reason, status and bars variants, plus MATCH_START, LOW_HEALTH and tagNotReady, and asserts no FORBIDDEN_WORDS_RE, undefined or NaN match and at least 20 distinct texts.
