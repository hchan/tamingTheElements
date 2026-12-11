---
status: done
sim: no
size: S
added: 2026-12-08
---

# Settings dom tests use the settings-kit fakeStore and flush

settings-os-prefs.dom.test.ts and settings-tester.dom.test.ts each define their own `fakeStore()` and 5-pass `flush()`, identical to the exports of src/ui/screens/settings-kit.ts. Delete the local copies and import from `./settings-kit`.
