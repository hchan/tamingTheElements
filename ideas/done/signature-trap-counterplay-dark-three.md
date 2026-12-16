---
status: done
added: 2026-12-15
sim: no
size: S
priority: medium
---

# Counterplay lines for Dust Devil and Stone Shell

`SIGNATURE_TRAP_COUNTERPLAY` in src/ui/screens/signature-traps.ts gains cyclonius "A melee hit for 10 breaks it." (trap-devil.test.ts: DEVIL_HP 10, melee for 10 breaks it) and rokcore "40 damage breaks it." (trap-shell.test.ts: SHELL_HP 40). Gnarlroot omitted (no backing sim test). Test in src/ui/screens/signature-traps.test.ts.
