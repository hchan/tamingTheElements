---
status: in-progress
added: 2026-11-29
---
# online-quick.ts file split

`src/game/app/online-quick.ts` was 497 lines against the 500 cap. Move the DOM-building part of `mount` (chat dock, chat setting, display-name control, lobby) into a sibling `online-quick-mount.ts`; behaviour unchanged, no network or core changes.

Resolution 2026-11-30: merged to main (online-quick-mount split; e2e rerun of online-quick.spec.ts still owed, PC exit 95).
