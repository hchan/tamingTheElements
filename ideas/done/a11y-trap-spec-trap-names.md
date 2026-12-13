---
status: done
added: 2026-12-13
priority: medium
---

# a11y-trap-spec-trap-names

tests/e2e/a11y-trap.spec.ts expected only base trap names; Pax announces "Your Grave Tusks placed." The regex is now built from TRAP_NAMES and SIGNATURE_TRAP_TEXT.
