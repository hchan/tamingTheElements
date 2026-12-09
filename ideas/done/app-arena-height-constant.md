---
status: done
sim: no
size: S
added: 2026-12-08
---

# Arena height constant in app files

`tutorial-avoid.ts` (`cardAvoidRect`) and `join-in-screen.ts` (private `ARENA_H`) hard-code 720. Use `LOGICAL_HEIGHT` from `../boot/viewport`. Behaviour unchanged.
