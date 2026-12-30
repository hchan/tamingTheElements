---
status: done
added: 2026-12-30
priority: medium
size: S
sim: no
class: bug
---
# A long hero name ran out of the picker's panel at 1024x768

"Sindarosa", "Cyclonius", "Glimmaw" and "Morblass" beside the portrait stuck out of the hero panel (up to 21 px).

## Outcome

The name block drops below the portrait when its longest word does not fit beside it (`main/08-hero-panel.css`).
Test: `tests/repo/hero-name-fits-css.test.ts`. Real-game headless screenshots on the PC at 1024x768 and 1280x720,
all 24 names inside the panel at both.
