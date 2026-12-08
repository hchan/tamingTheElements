---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# ?seed= above 4294967295 wraps silently

`parseUiFlags` accepts up to 10 digits then applies `>>> 0`, so `?seed=4294967296` gives 0. Return null above 0xFFFFFFFF.
