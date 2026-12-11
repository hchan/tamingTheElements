---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Objectives advance save callback runs after unmount

`src/ui/screens/objectives.ts`: the advance button's `d.store.save(next).then(...)` callback calls `show(...)` or `d.navigate('battleground')` even when the screen was unmounted while the save was pending (the load path already guards with `node !== page`). Guard the callback so nothing happens once unmounted; dom test with a controlled save promise.
