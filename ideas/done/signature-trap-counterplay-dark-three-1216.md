---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Counterplay lines for Dust Devil and Stone Shell (no code needed)

Checked on main 890d505af: `SIGNATURE_TRAP_COUNTERPLAY` in src/ui/screens/signature-traps.ts already has the Dust Devil line ("A melee hit for 10 breaks it.") and the
Stone Shell line ("40 damage breaks it."), and signature-traps.test.ts already asserts both. They were added by the earlier slug
signature-trap-counterplay-dark-three. Gnarlroot stays omitted. Nothing to change; no code edited.
