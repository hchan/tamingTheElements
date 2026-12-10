---
status: done
priority: low
added: 2026-12-08
---

# sfx unlock survives a throwing makeContext

Goal: if makeContext() throws (AudioContext construction refused), unlock catches it and stays silent instead of propagating out of the gesture listener.
