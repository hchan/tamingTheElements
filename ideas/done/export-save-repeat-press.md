---
status: done
added: 2026-12-30
priority: low
sim: no
class: bug
---

# Pressing Export save or Download replay again downloads the file twice

## Goal

While the file is still being prepared (slow storage, or the replay code still loading), further presses start no second download.

## Files

- `src/ui/screens/settings-sections.ts`, `src/game/app/download.ts` and their tests

## Outcome

Real for Export save and Download replay; both now start one download at a time and the buttons stay focusable. Tests: `src/ui/screens/settings-export.dom.test.ts`, `src/game/app/download-repeat.test.ts`. Import save and Start a new save download nothing, so were left as they were.
