---
status: done
added: 2026-11-29
sim: no
size: S
blocked-by: none
---

# PC e2e: fetch named screenshots

When e2e runs on the PC, screenshots come back hash-named under `report/data`. Make the router fetch the named files from SHOT_DIR (or add an index mapping hash to name) so builders and viewers need no extra step.
