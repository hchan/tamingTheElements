---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Local two-player: P2 keys collide with P1's SF preset

P2_BINDINGS were only checked against P1's default keys; the SF preset puts P1 on J K L I U O ..., so one key drove both players.
Fix: in local versus, P1's effective bindings drop every code P2 uses (alternates stay).
