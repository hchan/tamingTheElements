---
status: done
added: 2026-12-01
sim: no
size: S
---

# Lobby code line left-aligned

The "Game code: ABC 234" line in the Open games panel was centred while every other line is left-aligned. Left-align `#lobbyCode` (online-lobby.css), keep size and letter-spacing; e2e asserts its left edge matches the status line (+-2 px).
