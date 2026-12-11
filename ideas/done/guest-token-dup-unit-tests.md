---
status: done
sim: no
size: S
added: 2026-12-08
---

# Guest token store duplicate unit tests

src/testing/net/guest-token-store.test.ts repeats the unit tests of src/game/platform/guest-token-store.test.ts (expiry, 24 h cap, corrupt JSON, clear). Drop that block, keep the OnlineClient integration test, and add a second-store-instance read assertion to the platform test.
