---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# link-median-lower

`medianRtt` takes the upper middle value, so with 2 samples one slow sample moves the grade ([40,400] gives 400, poor).
Use the lower middle `s[(n-1)>>1]`; odd counts unchanged.
