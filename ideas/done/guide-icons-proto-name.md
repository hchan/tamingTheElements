---
status: done
added: 2026-12-01
---

# iconSvg proto-key leaks function source

## Problem

`iconSvg` in src/ui/screens/guide-icons.ts indexed `PATHS[name]` directly, so `iconSvg('constructor')` put "function Object() { [native code] }" into the path `d` attribute instead of the empty frame, and `__proto__` misbehaved too.

## Proposed fix

Use `Object.hasOwn(PATHS, name)` before reading the path.

## Test

guide-icons.dom.test.ts asserts an empty `d` for `constructor`, `__proto__`, `toString` and `hasOwnProperty`; it fails on the old code.
