---
status: done
sim: no
size: S
added: 2026-12-08
---

# Unexport internal constants in fx files

Remove `export` from constants in earth-light, gem-burst, heal-fx and floor-light that no other file (src, tests, tools) imports. No behaviour change.
