---
status: done
added: 2026-12-15
priority: medium
---

# Widen the banned-words scan

tests/repo/no-banned-words.test.ts scanned only src/ui, src/game/hud and src/game/app and ignored single lowercase tokens such as a title, alt or aria-label of 'capture'. Widened to all non-test src/game, user-visible sinks (title, alt, placeholder, aria-label, textContent, label) and index.html attributes and text, with bad-input fixtures. No real hit found.
