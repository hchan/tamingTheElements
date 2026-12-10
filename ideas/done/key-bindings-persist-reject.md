---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# key-bindings persist: handle a rejecting SaveStore

persist() in src/ui/screens/key-bindings.ts awaits store.load()/save() outside try, so a rejection skips NOT_SAVED_NOTE and is unhandled. Wrap the store branch in try/catch returning false.
