---
status: done
added: 2026-12-13
---

# Same-tab save no longer warns "changed in another tab"

Every `createIdbSaveStore` made its own random sender id, so a save by the ladder recorder's throwaway store (one per online match result)
reached the app store through BroadcastChannel and showed "Your save was changed in another tab". Fix: the sender id is one module-level
value per tab (`tabId` in `idb-save-store.ts`; a different tab still has a different id and still warns), and `online-quick.ts` reuses one
lazily created ladder store instead of creating (and leaking a channel for) a new one per match. Test: `idb-save-store.test.ts`
"same-tab save warning".
