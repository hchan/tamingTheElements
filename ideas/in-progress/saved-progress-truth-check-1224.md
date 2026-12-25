---
status: in-progress
added: 2026-12-24
priority: medium
class: bug
size: M
sim: no
---

# Saved progress truth check: nothing is lost, and failures are told plainly

A player never loses saved progress, and is told plainly when something could not be saved or read. List every store, check each
failure case (reload right after a write, tab closed mid-run, second tab, old data, damaged data, blocked or full storage,
unknown hero/arena id), record the table here before changing code, then fix the real defects.
