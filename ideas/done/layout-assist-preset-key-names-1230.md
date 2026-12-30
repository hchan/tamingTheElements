---
status: done
added: 2026-12-30
priority: low
size: S
sim: no
class: bug
---

# The Assist key and the fighting-game layout are named by what this keyboard prints

Help's control table follows the keyboard layout, but the Guide's Assist card, the Assist lesson, the Key Bindings note
about that key and the fighting-game layout button and status line kept the US letters (on Dvorak: "G" for the key that
prints I, "J K L" for H T N).

## Outcome

All five name the keys through `codeLabel`, so the US text is unchanged. Test: `src/ui/screens/layout-key-names.dom.test.ts`
(all 3 cases failed before the fix). No browser run.
