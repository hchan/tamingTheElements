---
status: in-progress
priority: medium
added: 2026-12-08
sim: no
size: S
---

# Konami matcher falls back by prefix overlap

advanceKonami reset to 1 or 0 on a wrong key, so Up Up Up Down ... never unlocked. Fall back to the longest prefix that is also a suffix (KMP style).
