---
status: idea
added: 2026-11-29
---

# Split settings.ts (483 lines)

sim: no | size: small | render-only

Move section builders from src/ui/screens/settings.ts into src/ui/screens/settings-groups.ts, following the settings-online/-speed/-touch pattern. settings.test.ts and settings.dom.test.ts unchanged. Does not touch settings-sections.dom.test.ts (another agent).

Acceptance: move-only, re-exports keep imports, file under 450 lines, existing tests unchanged plus a re-export identity check, gate:fast green. No REPO-MAP edit unless a test requires it.
