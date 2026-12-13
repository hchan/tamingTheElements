---
status: done
added: 2026-12-13
priority: medium
---

# Pad bindings lost when a new row's default clashes with a saved override

`parsePadOverrides` discarded the whole map when any two actions shared a button. Row `benchHeal` (default 17, commit bd7bdd077) clashed with
overrides saved before it existed (for example `pause: 17`), so every rebind was silently lost.

Fix: before the uniqueness check, a stored override equal to the default of a row with no stored value is dropped (the new row keeps its default).
Two stored values on one button still discard the whole map. Tests in `src/game/input/pad-bindings.test.ts`.
