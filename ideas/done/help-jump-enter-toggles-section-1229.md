---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# Enter opens and closes a Help section after Jump to

## Goal

After a "Jump to" button, Enter did nothing: focus sat on the heading inside the section summary.

## Outcome

Jump to, and Got it on the moved-keys note, now focus the section summary, so Enter and Space toggle it natively.

Test, seen failing first: `src/ui/screens/help-jump-enter.dom.test.ts`. happy-dom does not perform native Enter activation, so the test pins the focused element.

No browser run.
