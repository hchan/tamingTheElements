---
status: done
added: 2026-12-01
---

# padButtonFor proto-key returns Object

## Problem

`padButtonFor` read `o[id] ?? default`, which goes through the prototype: `padButtonFor({}, 'constructor')` returned the Object function and `'__proto__'` misbehaved the same way.

## Proposed fix

Read `o[id]` only when `Object.hasOwn(o, id)`; otherwise use the row default.

## Test

`src/game/input/pad-bindings.test.ts`: 'constructor', '__proto__' and 'toString' give the same as an unknown id. Fails on the old code, passes now.
