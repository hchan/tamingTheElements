---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# Handshake: non-positive expiresIn must fall back to 60 s

`session()` in `src/game/net/ws/online-handshake.ts` uses `num(expiresIn) || 60`, so a negative value gives a negative ttl: the token is already expired, the saved one is cleared on load, and every ticket() posts /session again (new guest identity). Use expiresIn only when > 0.
