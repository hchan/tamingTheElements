---
status: done
sim: no
size: S
added: 2026-12-08
---

# Delete the dead second name validator in net/ws/display-name.ts

validateName, normaliseName, loadName, saveName, NameProblem and NameResult in src/game/net/ws/display-name.ts are used only by their own test; the live validator is checkDisplayName in src/game/app/display-name.ts. Delete the dead code, keep NAME_MIN, NAME_MAX, NAME_STORAGE_KEY and NameStorage, and pin the constants in the test.
