---
status: done
sim: no
size: S
added: 2026-12-08
---

# Shared svgEl helper

guide.ts and tour-map.ts each defined the SVG namespace and a private attribute-setting helper. One exported `svgEl(tag, attrs, text?)` now lives in src/ui/dom.ts next to `el`; both private copies are removed. guide-icons.ts is left alone. Test: `svgEl` in src/ui/dom.dom.test.ts.
