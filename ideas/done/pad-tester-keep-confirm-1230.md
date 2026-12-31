---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# A gamepad cannot answer the "Keep cheat progress" question

## Goal

Settings, Advanced, Cheats opens the tester panel. Ticking "Keep cheat progress" asked with the browser's own confirm box, which a
gamepad cannot answer, so a player with only a pad was stuck on it.

## Outcome

The question is now the in-page dialog: Cancel is focused first, A answers, B cancels and the tester panel stays open (its own
Escape and Tab stand aside while the question is up). Test: `src/ui/tester/panel-pad-keep.dom.test.ts` (both cases failed first).
`tests/e2e/tester-mode.spec.ts` now clicks the in-page button; it was not run, and no real gamepad was tried.
