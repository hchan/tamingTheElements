---
status: done
sim: no
size: S
priority: low
added: 2026-12-08
---

# no-dom-imports guard: SAFE has a never-existing entry

Remove `src/ui/menu` from SAFE (it hid a string-fixture false positive in nightly-push-second-chance.test.ts), split that fixture, add an it that every SAFE entry resolves on disk.
