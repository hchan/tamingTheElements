---
status: done
added: 2026-12-15
priority: medium
---

# Screens: every button has an accessible name (dom test)

## Problem

No test pinned that every `button` on the main menu, settings, help and pick screens has a non-empty accessible name.

## Fix

`src/ui/screens/screens-a11y-names.dom.test.ts` mounts the four screens and checks aria-label, aria-labelledby or text content per button. No gaps found today; the test fails when a label is stripped (checked on the help "Back to top" button).
