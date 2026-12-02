---
status: done
added: 2026-12-01
---

# Practise button names its hero (a11y)

## Problem

Every hero panel has a button whose visible text is just "Practise". A screen reader listing buttons hears many identical
"Practise" entries and cannot tell which hero each opens.

## Proposed fix

In `src/ui/screens/hero-lesson.ts` (`practiseButton`) set `aria-label="Practise <heroProfile(id).name>"`. Visible text and
the `.heroPractise` class stay unchanged.

## Test

In `src/ui/screens/hero-lesson.dom.test.ts`, the existing Practise button test also asserts the `aria-label` equals
`Practise ${heroProfile(FIARA).name}`. It fails before the source edit.
