---
status: done
sim: no
size: S
added: 2026-12-08
---

# settings-sections test id consts

src/ui/screens/settings-sections.dom.test.ts still queries `#unlockGarrison` as a literal although settings-sections.ts exports `UNLOCK_GARRISON_ID` and `RECORD_PLAYTESTS_ID`. Replace the literal with the const via a template string selector. Test-only, src/ui only.
