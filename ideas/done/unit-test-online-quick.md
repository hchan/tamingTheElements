---
status: done
added: 2026-11-30
size: S
---

# Unit tests for online-quick.ts and online-quick-mount.ts

`pnpm pool:check --next` lists both files as untested by name. Add `online-quick.dom.test.ts` (module-level mount/unmount singleton, GENERIC_TEXT/restingSec re-exports) and `online-quick-mount.dom.test.ts` (mountQuickExtras: name control presence rules, setName callback, lobby, offTab). Tests only.

Done: online-quick.dom.test.ts and online-quick-mount.dom.test.ts exist.
