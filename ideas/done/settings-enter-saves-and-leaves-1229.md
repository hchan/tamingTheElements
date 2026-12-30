---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---
# Enter on a Settings checkbox, radio or slider saves and leaves the screen

## Goal

Enter on one control must not save the form and go to the main menu.

## Outcome

Settings is one form with a Save button, so a browser submits it on Enter from any checkbox, radio or slider: pressing Enter
on Show damage numbers, a game speed or a volume slider saved and left for the main menu. Those inputs now cancel Enter;
Save, Back, the section headings and the other buttons keep it. Test, seen failing first:
`src/ui/screens/settings-enter-key.dom.test.ts`.

No browser run: the implicit submission itself is the browser's and is not observed by the test.

## Files

- `src/ui/screens/settings.ts`
- `src/ui/screens/settings-enter-key.dom.test.ts`
