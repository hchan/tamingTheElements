---
status: done
priority: low
added: 2026-12-23
---

# Help lines for magic orbs (M8, dark)

## Problem

Help must explain magic orbs, Freeze and Remove once magic goes live, but never show a dark feature.

## Proposed fix

`controlSections` in src/ui/screens/help-controls.ts takes a `magicOn` argument (default `DEFAULT_SIM_FLAGS.withMagic`) and adds a "Magic" table (`MAGIC_ROWS`: orbs line, Freeze, Remove) only when on.

## Test

src/ui/screens/help-controls-more.test.ts: no Magic section at the default or false; three rows with magicOn; no banned words.

## Outcome

Built dark: Help shows the Magic table only while `withMagic` is on (default off, so nothing changes today). Test: src/ui/screens/help-controls-more.test.ts.
