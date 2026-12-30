---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---
# Two key hints say "unbound" for Cleanse or Run although a key still works

## Problem

With Cleanse's key taken by another action, the two-player key sheet read "Cleanse: unbound" though the extra Cleanse
key (\\) still cleansed. With Run's key taken, the same sheet read "Run: unbound" and the World Tour stage card showed an
"unbound" cap beside Tab, though Tab still ran.

## Outcome

Both name only the keys that work. Test: `src/ui/screens/arcade-versus-keys-unbound.dom.test.ts`.
