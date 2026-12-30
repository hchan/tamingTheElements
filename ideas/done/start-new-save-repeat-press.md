---
status: done
priority: low
added: 2026-12-30
class: bug
---

# A second press on "Start a new save" asks again while the first is still writing

On slow storage the button stayed live after the confirm, so another press reopened the question and could start over twice.

## Outcome

- A press while the first is still asking or writing is now ignored; the button stays focusable.
  Test: `src/ui/screens/settings-start-over.dom.test.ts`.
- "Import save" has no such fault: a press only opens the file chooser, and a question follows only a newly chosen file.
