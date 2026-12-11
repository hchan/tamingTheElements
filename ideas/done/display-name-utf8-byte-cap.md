---
status: done
priority: low
added: 2026-12-08
---

# Display name UTF-8 byte cap

`checkDisplayName` counts characters but the lobby caps UTF-8 bytes (LOBBY_NAME_MAX = 16), so "Élodie Brightfox" passes yet cannot host a room. Return 'long' when the byte length exceeds LOBBY_NAME_MAX.
