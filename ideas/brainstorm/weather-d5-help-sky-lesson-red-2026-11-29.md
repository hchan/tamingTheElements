---
status: idea
added: 2026-11-29
sim: no
size: small
---

# weather-d5-help.spec "Help lists the Sky lesson without banned words" red

Nightly full run at c4cabb0 (2026-11-29) failed it, unrecorded. Related done work: ideas/done/weather-d5-hud-help.md. Likely the Help copy gained a banned word (Classic, Arcade, ruleset, Capture) or the Sky lesson entry moved or was renamed.

Work: run `pnpm e2e -- weather-d5-help`, read the failing expect, fix the copy in the Help screen or update the spec locator; check src/ui/screens/help-static-copy.test.ts covers the same banned-word rule so a unit test catches it next time.

Files: tests/e2e/weather-d5-help.spec.ts, the Help screen copy under src/ui/screens.
