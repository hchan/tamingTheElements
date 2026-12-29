---
date: 2026-12-29
report: "On the hero picker a browser shortcut (Alt+Left, Cmd+Left, Ctrl+Shift+Delete) on a team row changed the assist or removed the hero and did nothing in the browser; in a fight Cmd, Ctrl or Alt with Enter on an action bar button used the action"
cause: "The team list and the action bar buttons read keydown without looking at Ctrl, Command or Alt (idea [browser-shortcut-handlers-1229](../../ideas/done/browser-shortcut-handlers-1229.md))"
test: "`src/ui/screens/team-stack-chords.dom.test.ts`, `src/game/app/touch-controls-chords.dom.test.ts`"
screenshot: "none"
---

Two defects found by reading the code; the table in docs/QA-REGRESSIONS.md is generated from these files.
