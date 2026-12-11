---
status: done
added: 2026-12-08
sim: no
size: S
---

# Edge tests for displayScaleOf and color-css

displayScaleOf must return 1 for prototype keys ('constructor', 'toString', '') (fix with Object.hasOwn if it does not). Split the color-css "pins the exact output formats" test per function and add edge cases (hex(0), hex(0xffffff), rgbCsv(0xffffff), rgbaCss(0xffffff,1)).
