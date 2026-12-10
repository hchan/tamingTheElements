---
status: done
sim: no
size: S
added: 2026-12-08
---
# Use RESET_STATUS in the key-bindings dom test

src/ui/screens/key-bindings.dom.test.ts hardcodes 'Key bindings reset to defaults.' while src/ui/screens/key-bindings.ts exports RESET_STATUS. Import the constant and assert against it so the test follows the copy. Test-only, src/ui only.
