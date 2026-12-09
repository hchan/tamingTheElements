---
status: done
sim: no
size: S
added: 2026-12-08
---

# Tester code status id constant

Export `TESTER_CODE_STATUS_ID = 'testerCodeStatus'` from src/ui/screens/settings-sections.ts, use it for `status.id`, and use it in
src/ui/screens/settings-tester.dom.test.ts instead of the `#testerCodeStatus` literals. The CSS selector literal stays.
