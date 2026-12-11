---
status: done
added: 2026-12-08
sim: no
size: S
---

# HUD cooldown seconds literal

Replace the magic `/ 50` in action-bar.ts, action-bar-tips.ts and announcer.ts with a file-local `const TICKS_PER_SEC = 1000 / TICK_MS`. Output text unchanged. hazard-look.ts stays pure and untouched.
