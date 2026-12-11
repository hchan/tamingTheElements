---
status: done
added: 2026-12-08
sim: no
priority: medium
---

# Settings export click test

No test clicks "Export save" in Settings. The click handler has no `.catch`, so a throwing
`exportJson` or download leaves the player with no message. Add a matching
`Export failed: <msg>` catch and a dom test (success, `{ok:false}`, thrown error).
