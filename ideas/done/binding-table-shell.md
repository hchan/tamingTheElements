---
status: done
sim: no
size: S
added: 2026-12-08
---

# binding-table-shell

Three functions repeat the keyBindingTable + srOnly caption (+ optional scope=col thead). Extract `bindingTable(caption, headers?)` into leaf src/ui/screens/binding-table.ts (imports only ../dom); use in key-bindings.ts and pad-bindings-section.ts.
