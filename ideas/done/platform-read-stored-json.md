---
status: done
sim: no
size: S
added: 2026-12-08
---

# readStoredJson helper for platform readers

`readVolumes` and `readTouchLayout` repeat the same try/getItem/JSON.parse/catch. Add `readStoredJson(store, key): unknown` next to `safeLocalStorage`
(undefined on no store, missing key, throwing getItem, invalid JSON) and switch both readers to it.
