---
status: done
added: 2026-12-13
priority: medium
Sim: no
---

# Lobby list ignores socket close

`startQuickLobby` ignored `{t:'closed'}`, so after the reconnect budget the list kept polling a dead link. Now a close (when no match was adopted) stops the mounted list, removes the holder and calls `onFail` once; `openQuickLive` shows "Open games unavailable" with the list button again. Code: `src/game/app/online-lobby-link.ts`, `online-quick-live.ts`; tests in the matching `.dom.test.ts` files.
